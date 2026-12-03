import express from 'express';
import { repo } from '../db/repository.ts';
import { StoredHandMeasurement, StoredMeal } from '../db/types.ts';
import { isSupabaseConfigured } from '../db/supabase.ts';
import {
  authenticateOrRegister,
  claimInitialAdmin,
  formatSupabaseAdminError,
  getAllUsersForAdmin,
  getBootstrapStatus,
  getUserAccessSummary,
  updateUserProfile,
  updateUserRoleByAdmin,
} from '../db/users.ts';
import {
  AuthRequest,
  requireActiveAccess,
  requireAdmin,
  requireAuth,
  SESSION_COOKIE_NAME,
} from '../middleware/auth.ts';
import { createSessionToken } from './session.ts';
import {
  getTesterCodesForAdmin,
  redeemTesterCode,
} from './testerCodes.ts';
import {
  computeDailyTargets,
  computeHydrationTarget,
  getBreakfastCombos,
  getHandPortionEducation,
  getNextMealSuggestion,
  getProteinDeficitSnackRecommendation,
  getProteinSnacksAndSupplements,
  getTrainingCarbBoosters,
} from './nutrition.ts';
import { analyzeHandPhoto, analyzeMealPhoto, HandCategory } from './gemini.ts';
import {
  ExportScope,
  generateUserTrackingCsv,
  getUserExportSummary,
} from './csvExport.ts';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getLast7DaysIso(anchorDate: string): string[] {
  const base = new Date(`${anchorDate}T12:00:00Z`);
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base.getTime() - i * 86400000);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

const authAttempts = new Map<string, { count: number; resetAt: number }>();
const redeemAttempts = new Map<number, { count: number; resetAt: number }>();

function checkAuthRateLimit(key: string): boolean {
  const now = Date.now();
  const record = authAttempts.get(key);
  if (record && record.resetAt > now && record.count >= 20) {
    return false;
  }
  return true;
}

function recordAuthFailure(key: string) {
  const now = Date.now();
  const record = authAttempts.get(key);
  if (!record || record.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    record.count += 1;
  }
}

function clearAuthFailure(key: string) {
  authAttempts.delete(key);
}

function setSessionCookie(req: express.Request, res: express.Response, token: string) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '');
  const isHttps = req.secure || forwardedProto.includes('https');
  const maxAgeSec = 7 * 24 * 60 * 60;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '');
  const isHttps = req.secure || forwardedProto.includes('https');
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'CHIRONUTRITION',
      storage: 'supabase',
      supabaseConfigured: isSupabaseConfigured(),
    });
  });

  app.get('/api/auth/bootstrap-status', async (_req, res) => {
    try {
      const status = await getBootstrapStatus();
      res.json(status);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Erreur statut système.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      const email = String(req.body?.email || '');
      const password = String(req.body?.password || '');
      const accessCode = req.body?.accessCode ? String(req.body.accessCode) : '';
      const rateKey = `${clientIp}:${email.trim().toLowerCase()}`;

      if (!checkAuthRateLimit(rateKey)) {
        return res.status(429).json({
          error: 'Trop de tentatives de connexion. Réessayez dans quelques minutes.',
        });
      }

      const result = await authenticateOrRegister({
        email,
        password,
        accessCode,
      });

      if (!result.ok) {
        recordAuthFailure(rateKey);
        return res.status(result.status).json({ error: result.message });
      }

      clearAuthFailure(rateKey);
      const token = createSessionToken(result.user.id);
      setSessionCookie(req, res, token);
      const targets = result.user.weightKg
        ? computeDailyTargets(result.user.weightKg, result.user.lipidsRatio, false)
        : null;
      const prefs = {
        dietaryHalal: result.user.dietaryHalal,
        dietaryKosher: result.user.dietaryKosher,
        dietaryVegan: result.user.dietaryVegan,
        intoleranceLactose: result.user.intoleranceLactose,
        intoleranceGluten: result.user.intoleranceGluten,
      };

      res.json({
        token,
        user: result.user,
        access: result.access,
        targets,
        proteinSnacks: getProteinSnacksAndSupplements(prefs),
        codeMessage: result.codeMessage,
      });
    } catch (error: any) {
      res.status(500).json({ error: formatSupabaseAdminError(error) || 'Erreur de connexion.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/auth/claim-admin', async (req, res) => {
    try {
      const email = String(req.body?.email || '');
      const password = String(req.body?.password || '');

      const result = await claimInitialAdmin(email, password);
      if (!result.ok) {
        return res.status(result.status).json({ error: result.message });
      }

      const token = createSessionToken(result.user.id);
      setSessionCookie(req, res, token);
      res.status(201).json({
        token,
        user: result.user,
        access: result.access,
        targets: null,
        proteinSnacks: getProteinSnacksAndSupplements({
          dietaryHalal: false,
          dietaryKosher: false,
          dietaryVegan: false,
          intoleranceLactose: false,
          intoleranceGluten: false,
        }),
      });
    } catch (error: any) {
      res.status(500).json({
        error:
          formatSupabaseAdminError(error) ||
          'Impossible d’initialiser le compte administrateur.',
      });
    }
  });

  // Current authenticated user + access summary + targets
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = req.dbUser!;
      const access = req.access!;
      const targets = dbUser.weightKg
        ? computeDailyTargets(dbUser.weightKg, dbUser.lipidsRatio, false)
        : null;
      const prefs = {
        dietaryHalal: dbUser.dietaryHalal,
        dietaryKosher: dbUser.dietaryKosher,
        dietaryVegan: dbUser.dietaryVegan,
        intoleranceLactose: dbUser.intoleranceLactose,
        intoleranceGluten: dbUser.intoleranceGluten,
      };
      const proteinSnacks = getProteinSnacksAndSupplements(prefs);

      res.json({
        user: dbUser,
        access,
        targets,
        proteinSnacks,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Erreur serveur.' });
    }
  });

  // Onboarding / Profile registration & update
  app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const b = req.body ?? {};
      if (
        !b.firstName ||
        !b.lastName ||
        !Number(b.age) ||
        !Number(b.heightCm) ||
        !Number(b.weightKg) ||
        !Number(b.waistCm)
      ) {
        return res.status(400).json({
          error:
            'Veuillez renseigner tous les champs morphologiques obligatoires.',
        });
      }

      const updated = await updateUserProfile(req.dbUser!.id, {
        firstName: String(b.firstName),
        lastName: String(b.lastName),
        age: Number(b.age),
        heightCm: Number(b.heightCm),
        weightKg: Number(b.weightKg),
        waistCm: Number(b.waistCm),
        activityLevel: String(b.activityLevel || 'moderate'),
        sportFrequency: String(b.sportFrequency || '3-4'),
        personalGoal: String(b.personalGoal || 'maintenance'),
        dietaryHalal: Boolean(b.dietaryHalal),
        dietaryKosher: Boolean(b.dietaryKosher),
        dietaryVegan: Boolean(b.dietaryVegan),
        intoleranceLactose: Boolean(b.intoleranceLactose),
        intoleranceGluten: Boolean(b.intoleranceGluten),
        lipidsRatio: Number(b.lipidsRatio || 1.2),
      });

      res.json({
        user: updated,
        targets: computeDailyTargets(
          updated.weightKg || 70,
          updated.lipidsRatio,
          false
        ),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Erreur mise à jour profil.' });
    }
  });

  // CSV EXPORT FOR USER'S OWN TRACKING DATA
  app.get('/api/export/summary', requireAuth, async (req: AuthRequest, res) => {
    try {
      const summary = await getUserExportSummary(req.dbUser!.id);
      res.json(summary);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Erreur comptage export.' });
    }
  });

  app.get('/api/export/csv', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rawScope = String(req.query.scope || 'all');
      const validScopes: ExportScope[] = ['all', 'meals', 'hand'];
      if (!validScopes.includes(rawScope as ExportScope)) {
        return res.status(400).json({ error: 'Périmètre d’export invalide.' });
      }
      const scope = rawScope as ExportScope;
      const { csv, rowCount, filename } = await generateUserTrackingCsv(
        req.dbUser!.id,
        scope
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Export-Row-Count', String(rowCount));
      res.send(csv);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Erreur export CSV.' });
    }
  });

  // Redeem server-side client or tester access code
  app.post(
    '/api/access/redeem-code',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const userId = req.dbUser!.id;
        const now = Date.now();
        const record = redeemAttempts.get(userId);
        if (record && record.resetAt > now && record.count >= 15) {
          return res.status(429).json({
            error: 'Trop de tentatives. Veuillez réessayer dans quelques minutes.',
          });
        }

        const code = String(req.body?.code || '');
        const result = await redeemTesterCode(userId, code);
        if (!result.ok) {
          if (!record || record.resetAt <= now) {
            redeemAttempts.set(userId, {
              count: 1,
              resetAt: now + 15 * 60 * 1000,
            });
          } else {
            record.count += 1;
          }
          return res.status(result.status).json({ error: result.message });
        }

        redeemAttempts.delete(userId);
        const access = await getUserAccessSummary(userId, req.dbUser!.role);
        res.json({
          message: result.message,
          expiresAt: result.expiresAt,
          access,
        });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur activation code.' });
      }
    }
  );

  // HAND MEASUREMENTS (requires active access)
  app.get(
    '/api/hand-measurements',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const rows = await repo.listHandMeasurements(req.dbUser!.id);
        const latestByCategory: Record<string, StoredHandMeasurement> = {};
        for (const row of rows) {
          if (!latestByCategory[row.category]) {
            latestByCategory[row.category] = row;
          }
        }
        res.json({ measurements: rows, latestByCategory });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur chargement mesures.' });
      }
    }
  );

  app.post(
    '/api/hand-measurements/analyze',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const { imageBase64, mimeType, category } = req.body ?? {};
        const validCategories: HandCategory[] = [
          'protein',
          'carbs',
          'veggies',
          'fats',
        ];
        if (!imageBase64 || !validCategories.includes(category)) {
          return res.status(400).json({
            error: 'Image et catégorie de mesure valides requises.',
          });
        }

        const analysis = await analyzeHandPhoto(
          String(imageBase64),
          String(mimeType || 'image/jpeg'),
          category,
          req.dbUser!.weightKg ?? undefined
        );

        res.json({ analysis });
      } catch (error: any) {
        console.error('Hand analysis error:', error);
        res.status(500).json({
          error:
            error.message ||
            'Impossible d’analyser la photo de la main. Vérifiez la configuration de GEMINI_API_KEY.',
        });
      }
    }
  );

  app.post(
    '/api/hand-measurements',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const {
          category,
          estimatedSurfaceCm2,
          estimatedGramsRef,
          manualOverrideGrams,
          aiNotes,
          photoDataUrl,
        } = req.body ?? {};

        if (!['protein', 'carbs', 'veggies', 'fats'].includes(category)) {
          return res.status(400).json({ error: 'Catégorie invalide.' });
        }

        const measurement = await repo.createHandMeasurement({
          userId: req.dbUser!.id,
          category,
          estimatedSurfaceCm2: Number(estimatedSurfaceCm2) || 0,
          estimatedGramsRef: Number(estimatedGramsRef) || 0,
          manualOverrideGrams:
            manualOverrideGrams !== undefined && manualOverrideGrams !== null
              ? Number(manualOverrideGrams)
              : null,
          validated: true,
          aiNotes: aiNotes ? String(aiNotes) : null,
          photoDataUrl: photoDataUrl
            ? String(photoDataUrl).slice(0, 250000)
            : null,
        });

        res.status(201).json({ measurement });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur sauvegarde mesure.' });
      }
    }
  );

  app.delete(
    '/api/hand-measurements/:id',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res
            .status(400)
            .json({ error: 'Identifiant de mesure invalide.' });
        }

        const deletedId = await repo.deleteHandMeasurement(id, req.dbUser!.id);
        if (deletedId === null) {
          return res.status(404).json({ error: 'Mesure introuvable.' });
        }

        res.json({ ok: true, id: deletedId });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur suppression mesure.' });
      }
    }
  );

  // DAILY DASHBOARD
  app.get(
    '/api/dashboard',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const dbUser = req.dbUser!;
        const date = String(req.query.date || getTodayIso());
        const last7Dates = getLast7DaysIso(date);
        const startDate = last7Dates[0];

        const [dayRows, weekMeals, handRows] = await Promise.all([
          repo.listDailyDaysRange(dbUser.id, startDate, date),
          repo.listMealsRange(dbUser.id, startDate, date),
          repo.listHandMeasurements(dbUser.id),
        ]);

        const currentDayRow = dayRows.find((d) => d.date === date) ?? null;
        const isTrainingDay = currentDayRow?.isTrainingDay ?? false;

        const targets = computeDailyTargets(
          dbUser.weightKg || 70,
          dbUser.lipidsRatio || 1.2,
          isTrainingDay
        );

        const todayMeals = weekMeals.filter((m) => m.date === date);

        const consumed = todayMeals.reduce(
          (acc, m) => {
            acc.proteinG += m.proteinG;
            acc.carbsG += m.carbsG;
            acc.fatsG += m.fatsG;
            acc.veggiesPortions += m.veggiesPortions;
            acc.calories += m.calories;
            return acc;
          },
          { proteinG: 0, carbsG: 0, fatsG: 0, veggiesPortions: 0, calories: 0 }
        );

        const deltas = {
          proteinG: Math.round((consumed.proteinG - targets.proteinG) * 10) / 10,
          carbsG: Math.round((consumed.carbsG - targets.carbsG) * 10) / 10,
          fatsG: Math.round((consumed.fatsG - targets.fatsG) * 10) / 10,
        };

        const prefs = {
          dietaryHalal: dbUser.dietaryHalal,
          dietaryKosher: dbUser.dietaryKosher,
          dietaryVegan: dbUser.dietaryVegan,
          intoleranceLactose: dbUser.intoleranceLactose,
          intoleranceGluten: dbUser.intoleranceGluten,
        };

        const breakfastLogged = todayMeals.filter(
          (m) => m.mealType === 'breakfast'
        );
        const breakfastProteinTotal = breakfastLogged.reduce(
          (s, m) => s + m.proteinG,
          0
        );

        const alerts: Array<{
          id: string;
          severity: 'warning' | 'danger' | 'info';
          title: string;
          message: string;
        }> = [];

        if (currentDayRow?.proteinCarryoverPending) {
          alerts.push({
            id: 'protein-carryover',
            severity: 'danger',
            title: 'Report protéique requis au prochain repas',
            message:
              currentDayRow.proteinCarryoverNote ||
              `Un déficit de ${Math.round(
                currentDayRow.proteinCarryoverGrams
              )} g de protéines a été reporté. Ajustez la composition du prochain repas.`,
          });
        }

        if (breakfastLogged.length > 0 && breakfastProteinTotal < 30) {
          alerts.push({
            id: 'breakfast-min-30',
            severity: 'warning',
            title: 'Petit-déjeuner sous le seuil de 30 g de protéines',
            message: `Vous avez consommé ${Math.round(
              breakfastProteinTotal
            )} g au petit-déjeuner. Complétez avec une source protéinée adaptée (minimum 30 g recommandé).`,
          });
        }

        if (isTrainingDay && !currentDayRow?.trainingCarbBonusClaimed) {
          alerts.push({
            id: 'training-carb-bonus',
            severity: 'info',
            title: 'Jour d’entraînement : +20 à 30 g de glucides disponibles',
            message:
              'Pensez à ajouter votre complément glucidique (fruits, crème de riz ou galettes de riz) autour de la séance.',
          });
        }

        const progression7Days = last7Dates.map((d) => {
          const dMeals = weekMeals.filter((m) => m.date === d);
          const dConfig = dayRows.find((r) => r.date === d);
          const dTargets = computeDailyTargets(
            dbUser.weightKg || 70,
            dbUser.lipidsRatio || 1.2,
            dConfig?.isTrainingDay ?? false
          );
          const p = dMeals.reduce((s, m) => s + m.proteinG, 0);
          const c = dMeals.reduce((s, m) => s + m.carbsG, 0);
          const f = dMeals.reduce((s, m) => s + m.fatsG, 0);
          return {
            date: d,
            isTrainingDay: dConfig?.isTrainingDay ?? false,
            proteinG: Math.round(p),
            carbsG: Math.round(c),
            fatsG: Math.round(f),
            proteinTargetG: dTargets.proteinG,
            carbsTargetG: dTargets.carbsG,
            fatsTargetG: dTargets.fatsG,
            mealsCount: dMeals.length,
          };
        });

        const hasDinner = todayMeals.some((m) => m.mealType === 'dinner');
        const hasLunch = todayMeals.some((m) => m.mealType === 'lunch');
        const isDinnerNext = hasLunch && !hasDinner;

        const nextMealSuggestion = getNextMealSuggestion(
          Math.max(0, targets.proteinG - consumed.proteinG),
          Math.max(0, targets.carbsG - consumed.carbsG),
          Math.max(0, targets.fatsG - consumed.fatsG),
          isDinnerNext,
          currentDayRow?.proteinCarryoverPending ?? false,
          currentDayRow?.proteinCarryoverGrams ?? 0,
          prefs
        );

        const calibratedGrams: Partial<
          Record<'protein' | 'carbs' | 'veggies' | 'fats', number>
        > = {};
        for (const h of handRows) {
          if (
            (h.category === 'protein' ||
              h.category === 'carbs' ||
              h.category === 'veggies' ||
              h.category === 'fats') &&
            calibratedGrams[h.category] === undefined
          ) {
            calibratedGrams[h.category] =
              h.manualOverrideGrams ?? h.estimatedGramsRef;
          }
        }

        const handEducation = getHandPortionEducation(
          {
            weightKg: dbUser.weightKg || 70,
            heightCm: dbUser.heightCm,
            waistCm: dbUser.waistCm,
            activityLevel: dbUser.activityLevel,
            sportFrequency: dbUser.sportFrequency,
            personalGoal: dbUser.personalGoal,
            lipidsRatio: dbUser.lipidsRatio || 1.2,
            isTrainingDay,
            prefs,
            calibratedGrams,
          },
          targets
        );

        const proteinDeficitSnackPlan = getProteinDeficitSnackRecommendation(
          Math.max(0, targets.proteinG - consumed.proteinG),
          prefs
        );

        const hydrationTarget = computeHydrationTarget(
          dbUser.weightKg || 70,
          isTrainingDay
        );
        const waterGlasses = currentDayRow?.waterGlasses ?? 0;

        res.json({
          date,
          isTrainingDay,
          dailyDay: currentDayRow,
          targets,
          hydration: {
            waterGlasses,
            glassVolumeMl: hydrationTarget.glassVolumeMl,
            consumedMl: waterGlasses * hydrationTarget.glassVolumeMl,
            targetMl: hydrationTarget.targetMl,
            targetGlasses: hydrationTarget.targetGlasses,
            weightKgUsed: hydrationTarget.weightKgUsed,
            trainingBonusMl: hydrationTarget.trainingBonusMl,
          },
          consumed: {
            proteinG: Math.round(consumed.proteinG * 10) / 10,
            carbsG: Math.round(consumed.carbsG * 10) / 10,
            fatsG: Math.round(consumed.fatsG * 10) / 10,
            veggiesPortions: Math.round(consumed.veggiesPortions * 10) / 10,
            calories: Math.round(consumed.calories),
          },
          deltas,
          meals: todayMeals,
          alerts,
          progression7Days,
          breakfastCombos: getBreakfastCombos(prefs),
          trainingCarbBoosters: getTrainingCarbBoosters(prefs),
          proteinSnacks: getProteinSnacksAndSupplements(prefs),
          nextMealSuggestion,
          handEducation,
          proteinDeficitSnackPlan,
        });
      } catch (error: any) {
        console.error('Dashboard error:', error);
        res
          .status(500)
          .json({ error: error.message || 'Erreur tableau de bord.' });
      }
    }
  );

  app.post(
    '/api/daily-day/training',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const userId = req.dbUser!.id;
        const date = String(req.body?.date || getTodayIso());
        const isTrainingDay = Boolean(req.body?.isTrainingDay);
        const trainingCarbChoice = req.body?.trainingCarbChoice
          ? String(req.body.trainingCarbChoice)
          : null;
        const claimCarbBonus = Boolean(req.body?.claimCarbBonus);

        const existing = await repo.findDailyDay(userId, date);
        const row = await repo.upsertDailyDay(userId, date, {
          isTrainingDay,
          trainingCarbBonusClaimed: claimCarbBonus
            ? true
            : isTrainingDay
            ? existing?.trainingCarbBonusClaimed ?? false
            : false,
          trainingCarbChoice:
            trainingCarbChoice ??
            (isTrainingDay ? existing?.trainingCarbChoice ?? null : null),
        });

        res.json({ dailyDay: row });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur mise à jour journée.' });
      }
    }
  );

  app.post(
    '/api/daily-day/hydration',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const userId = req.dbUser!.id;
        const rawDate = req.body?.date ? String(req.body.date) : getTodayIso();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
          return res
            .status(400)
            .json({ error: 'Format de date invalide (AAAA-MM-JJ requis).' });
        }

        const hasDelta = req.body?.delta !== undefined;
        const hasExact = req.body?.waterGlasses !== undefined;
        if (!hasDelta && !hasExact) {
          return res
            .status(400)
            .json({ error: 'Paramètre delta ou waterGlasses requis.' });
        }

        let delta = 0;
        let exactGlasses: number | null = null;
        if (hasExact) {
          const parsed = Number(req.body.waterGlasses);
          if (!Number.isInteger(parsed) || parsed < 0 || parsed > 40) {
            return res
              .status(400)
              .json({ error: 'Nombre de verres invalide (0 à 40).' });
          }
          exactGlasses = parsed;
        } else {
          const parsedDelta = Number(req.body.delta);
          if (
            !Number.isInteger(parsedDelta) ||
            parsedDelta < -10 ||
            parsedDelta > 10
          ) {
            return res
              .status(400)
              .json({ error: 'Variation de verres invalide (-10 à +10).' });
          }
          delta = parsedDelta;
        }

        const existing = await repo.findDailyDay(userId, rawDate);
        const currentGlasses = existing?.waterGlasses ?? 0;
        const nextGlasses =
          exactGlasses !== null
            ? exactGlasses
            : Math.max(0, Math.min(40, currentGlasses + delta));

        const row = await repo.upsertDailyDay(userId, rawDate, {
          waterGlasses: nextGlasses,
        });

        res.json({
          dailyDay: row,
          waterGlasses: row.waterGlasses,
          consumedMl: row.waterGlasses * 250,
        });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur mise à jour hydratation.' });
      }
    }
  );

  app.post(
    '/api/daily-day/clear-carryover',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const userId = req.dbUser!.id;
        const date = String(req.body?.date || getTodayIso());

        const existing = await repo.findDailyDay(userId, date);
        if (existing) {
          await repo.upsertDailyDay(userId, date, {
            proteinCarryoverPending: false,
            proteinCarryoverGrams: 0,
            proteinCarryoverNote: null,
          });
        }

        res.json({ ok: true });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur mise à jour report.' });
      }
    }
  );

  // MEAL PHOTO ANALYSIS & LOGGING
  app.post(
    '/api/meals/analyze-photo',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const { imageBase64, mimeType, mealType } = req.body ?? {};
        if (!imageBase64) {
          return res
            .status(400)
            .json({ error: 'Photographie du repas requise.' });
        }
        const dbUser = req.dbUser!;
        const analysis = await analyzeMealPhoto(
          String(imageBase64),
          String(mimeType || 'image/jpeg'),
          String(mealType || 'lunch'),
          {
            dietaryHalal: dbUser.dietaryHalal,
            dietaryKosher: dbUser.dietaryKosher,
            dietaryVegan: dbUser.dietaryVegan,
            intoleranceLactose: dbUser.intoleranceLactose,
            intoleranceGluten: dbUser.intoleranceGluten,
          }
        );

        res.json({ analysis });
      } catch (error: any) {
        console.error('Meal analysis error:', error);
        res.status(500).json({
          error:
            error.message ||
            'Erreur lors de l’analyse photo du repas. Vérifiez GEMINI_API_KEY.',
        });
      }
    }
  );

  app.post(
    '/api/meals',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const dbUser = req.dbUser!;
        const b = req.body ?? {};
        const date = String(b.date || getTodayIso());
        const rawMealType = String(b.mealType || 'lunch');
        const mealType: StoredMeal['mealType'] = [
          'breakfast',
          'lunch',
          'dinner',
          'snack',
        ].includes(rawMealType)
          ? (rawMealType as StoredMeal['mealType'])
          : 'lunch';
        const title = String(b.title || 'Repas enregistré');
        const items = Array.isArray(b.items) ? b.items : [];
        const proteinG = Math.max(0, Number(b.proteinG) || 0);
        const carbsG = Math.max(0, Number(b.carbsG) || 0);
        const fatsG = Math.max(0, Number(b.fatsG) || 0);
        const veggiesPortions = Math.max(0, Number(b.veggiesPortions) || 0);
        const calories =
          Number(b.calories) ||
          Math.round(proteinG * 4 + carbsG * 4 + fatsG * 9);
        const proteinDeficitAction = b.proteinDeficitAction
          ? String(b.proteinDeficitAction)
          : null;
        const deficitGrams = Math.max(0, Number(b.deficitGrams) || 0);

        const dayRow = await repo.findDailyDay(dbUser.id, date);
        const targets = computeDailyTargets(
          dbUser.weightKg || 70,
          dbUser.lipidsRatio || 1.2,
          dayRow?.isTrainingDay ?? false
        );

        let targetProtein = 30;
        if (mealType === 'breakfast')
          targetProtein = targets.mealDistribution.breakfast.minProteinG;
        else if (mealType === 'lunch')
          targetProtein = targets.mealDistribution.lunch.proteinG;
        else if (mealType === 'dinner')
          targetProtein = targets.mealDistribution.dinner.proteinG;
        else targetProtein = 15;

        let status: 'conforme' | 'insuffisant' | 'excedentaire' = 'conforme';
        if (proteinG < targetProtein * 0.85) {
          status = 'insuffisant';
        } else if (
          proteinG > targetProtein * 1.45 ||
          calories > targets.calories * 0.65
        ) {
          status = 'excedentaire';
        }

        const insertedMeal = await repo.createMeal({
          userId: dbUser.id,
          date,
          mealType,
          title,
          itemsJson: JSON.stringify(items),
          proteinG,
          carbsG,
          fatsG,
          veggiesPortions,
          calories,
          status,
          proteinDeficitAction,
          confirmedByUser: true,
          isFavorite: Boolean(b.isFavorite),
          photoDataUrl: b.photoDataUrl
            ? String(b.photoDataUrl).slice(0, 250000)
            : null,
          aiConfidenceNote: b.aiConfidenceNote
            ? String(b.aiConfidenceNote)
            : null,
        });

        if (proteinDeficitAction === 'deferred_next_meal') {
          const carryoverAmount =
            deficitGrams > 0
              ? deficitGrams
              : Math.max(10, Math.round(targetProtein - proteinG));
          const note = `Déficit de ${carryoverAmount} g de protéines reporté depuis « ${title} ». Modifiez la composition du repas suivant pour combler l’écart.`;

          await repo.upsertDailyDay(dbUser.id, date, {
            proteinCarryoverPending: true,
            proteinCarryoverGrams:
              (dayRow?.proteinCarryoverGrams || 0) + carryoverAmount,
            proteinCarryoverNote: note,
          });
        } else if (
          dayRow?.proteinCarryoverPending &&
          (mealType === 'lunch' ||
            mealType === 'dinner' ||
            mealType === 'snack') &&
          proteinG >= targetProtein
        ) {
          await repo.upsertDailyDay(dbUser.id, date, {
            proteinCarryoverPending: false,
            proteinCarryoverGrams: 0,
            proteinCarryoverNote: null,
          });
        }

        res.status(201).json({ meal: insertedMeal });
      } catch (error: any) {
        console.error('Save meal error:', error);
        res
          .status(500)
          .json({ error: error.message || 'Erreur enregistrement repas.' });
      }
    }
  );

  app.get(
    '/api/meals/favorites',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const favoriteMeals = await repo.listFavoriteMeals(req.dbUser!.id);
        res.json({ meals: favoriteMeals });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur chargement des favoris.' });
      }
    }
  );

  app.patch(
    '/api/meals/:id/favorite',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const mealId = Number(req.params.id);
        if (!Number.isInteger(mealId) || mealId <= 0) {
          return res.status(400).json({ error: 'ID de repas invalide.' });
        }

        const isFavorite = req.body?.isFavorite;
        if (typeof isFavorite !== 'boolean') {
          return res
            .status(400)
            .json({ error: 'Le champ isFavorite doit être un booléen.' });
        }

        const updatedMeal = await repo.setMealFavorite(
          mealId,
          req.dbUser!.id,
          isFavorite
        );
        if (!updatedMeal) {
          return res.status(404).json({ error: 'Repas introuvable.' });
        }

        res.json({ meal: updatedMeal });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur mise à jour favori.' });
      }
    }
  );

  app.delete(
    '/api/meals/:id',
    requireAuth,
    requireActiveAccess,
    async (req: AuthRequest, res) => {
      try {
        const mealId = Number(req.params.id);
        if (!Number.isInteger(mealId) || mealId <= 0) {
          return res.status(400).json({ error: 'ID invalide.' });
        }

        const removed = await repo.deleteMeal(mealId, req.dbUser!.id);
        if (!removed) {
          return res.status(404).json({ error: 'Repas introuvable.' });
        }

        res.json({ ok: true });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur suppression repas.' });
      }
    }
  );

  // ADMIN ENDPOINTS
  app.get(
    '/api/admin/overview',
    requireAuth,
    requireAdmin,
    async (_req: AuthRequest, res) => {
      try {
        const [usersList, codesList] = await Promise.all([
          getAllUsersForAdmin(),
          getTesterCodesForAdmin(),
        ]);
        res.json({
          users: usersList,
          testerCodes: codesList,
        });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur administration.' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:id/role',
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res) => {
      try {
        const targetId = Number(req.params.id);
        const role = req.body?.role === 'admin' ? 'admin' : 'user';
        if (targetId === req.dbUser!.id && role !== 'admin') {
          return res.status(400).json({
            error:
              'Vous ne pouvez pas retirer votre propre rôle administrateur.',
          });
        }
        const updated = await updateUserRoleByAdmin(targetId, role);
        if (!updated) {
          return res.status(404).json({ error: 'Utilisateur introuvable.' });
        }
        res.json({ user: updated });
      } catch (error: any) {
        res
          .status(500)
          .json({ error: error.message || 'Erreur mise à jour rôle.' });
      }
    }
  );

  return app;
}
