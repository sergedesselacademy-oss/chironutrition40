import crypto from 'crypto';
import { repo } from './repository.ts';
import { StoredUser } from './types.ts';
import { hashPassword, verifyPassword } from '../server/session.ts';
import {
  ensureTesterCodesSeeded,
  isClientMasterCode,
  isConfiguredAdminPasscode,
  redeemTesterCode,
} from '../server/testerCodes.ts';

export type PublicUser = Omit<StoredUser, 'passwordHash'>;

export function sanitizeUser(user: StoredUser): PublicUser {
  const { passwordHash: _ignored, ...rest } = user;
  return rest;
}

export interface AccessSummary {
  hasAccess: boolean;
  source: 'admin' | 'client' | 'tester_code' | 'none';
  status: string;
  expiresAt: string | null;
  cancelAtPeriodEnd: boolean;
  daysRemaining: number;
  subscriptionId: number | null;
}

export async function getUserById(userId: number): Promise<PublicUser | null> {
  const found = await repo.findUserById(userId);
  return found ? sanitizeUser(found) : null;
}

export async function getOrCreateSupabaseAuthUser(
  uid: string,
  email: string
): Promise<PublicUser> {
  const normalizedEmail = email.trim().toLowerCase();
  const byUid = await repo.findUserByUid(uid);
  if (byUid) {
    if (normalizedEmail && byUid.email !== normalizedEmail) {
      const updated = await repo.updateUserFields(byUid.id, {
        email: normalizedEmail,
      });
      return sanitizeUser(updated ?? byUid);
    }
    return sanitizeUser(byUid);
  }

  const byEmail = normalizedEmail
    ? await repo.findUserByEmail(normalizedEmail)
    : null;
  if (byEmail) {
    return sanitizeUser(byEmail);
  }

  const created = await repo.createUser({
    uid,
    email: normalizedEmail,
    passwordHash: '',
    role: 'user',
  });
  return sanitizeUser(created);
}

export function formatSupabaseAdminError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (/invalid api key/i.test(msg)) {
    return 'Clé SUPABASE_SERVICE_ROLE_KEY invalide ou différente du projet défini dans VITE_SUPABASE_URL.';
  }
  if (/schema cache|does not exist|relation .* does not exist/i.test(msg)) {
    return 'Tables Supabase absentes : exécutez supabase/migrations/0001_init.sql dans le SQL Editor de Supabase.';
  }
  if (/fetch failed|enotfound|econnrefused/i.test(msg)) {
    return 'Impossible de joindre le serveur Supabase configuré dans VITE_SUPABASE_URL.';
  }
  return msg || 'Erreur de connexion à Supabase.';
}

export async function getBootstrapStatus(): Promise<{
  adminClaimed: boolean;
  adminPasscodeConfigured: boolean;
  storageMode: 'supabase';
  supabaseReady: boolean;
  supabaseError: string | null;
}> {
  const adminPasscodeConfigured = Boolean(
    (process.env.ADMIN_PASSCODE || '').trim()
  );
  try {
    const adminClaimed = await repo.hasAnyAdmin();
    return {
      adminClaimed,
      adminPasscodeConfigured,
      storageMode: 'supabase',
      supabaseReady: true,
      supabaseError: null,
    };
  } catch (err) {
    return {
      adminClaimed: false,
      adminPasscodeConfigured,
      storageMode: 'supabase',
      supabaseReady: false,
      supabaseError: formatSupabaseAdminError(err),
    };
  }
}

export async function claimInitialAdmin(
  rawEmail: string,
  password: string
): Promise<
  | { ok: true; user: PublicUser; access: AccessSummary }
  | { ok: false; status: number; message: string }
> {
  if ((process.env.ADMIN_PASSCODE || '').trim()) {
    return {
      ok: false,
      status: 403,
      message: 'Un code administrateur est déjà configuré côté serveur.',
    };
  }

  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, message: 'Adresse e-mail invalide.' };
  }
  if (!password || password.length < 8) {
    return {
      ok: false,
      status: 400,
      message: 'Le mot de passe doit contenir au moins 8 caractères.',
    };
  }

  if (await repo.hasAnyAdmin()) {
    return {
      ok: false,
      status: 403,
      message: 'Le compte administrateur initial a déjà été configuré.',
    };
  }

  if (await repo.findUserByEmail(email)) {
    return {
      ok: false,
      status: 409,
      message: 'Un compte existe déjà avec cette adresse e-mail.',
    };
  }

  const passwordHash = await hashPassword(password);
  const created = await repo.createUser({
    uid: `usr_${crypto.randomUUID()}`,
    email,
    passwordHash,
    role: 'admin',
  });

  const access = await getUserAccessSummary(created.id, created.role);
  return {
    ok: true,
    user: sanitizeUser(created),
    access,
  };
}

export async function authenticateOrRegister(params: {
  email: string;
  password?: string;
  accessCode?: string;
}): Promise<
  | {
      ok: true;
      user: PublicUser;
      access: AccessSummary;
      codeMessage: string | null;
      isNewUser: boolean;
    }
  | { ok: false; status: number; message: string }
> {
  const email = (params.email || '').trim().toLowerCase();
  const password = (params.password || '').trim();
  const rawCode = (params.accessCode || '').trim();
  const normalizedCode = rawCode.toUpperCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    return {
      ok: false,
      status: 400,
      message: 'Adresse e-mail invalide. Veuillez vérifier votre saisie.',
    };
  }

  if (!password && !rawCode) {
    return {
      ok: false,
      status: 400,
      message: 'Veuillez saisir votre code d’accès.',
    };
  }

  await ensureTesterCodesSeeded();

  const existing = await repo.findUserByEmail(email);

  if (existing) {
    let currentUser = existing;
    let codeMessage: string | null = null;

    if (password) {
      const validPwd = existing.passwordHash
        ? await verifyPassword(password, existing.passwordHash)
        : false;
      if (!validPwd) {
        return {
          ok: false,
          status: 401,
          message: 'Adresse e-mail ou mot de passe incorrect.',
        };
      }
    } else {
      // Connexion directe par E-mail + Code d'accès (tunnel Systeme.io ou testeur)
      const isAdminCode = isConfiguredAdminPasscode(rawCode);
      if (existing.role === 'admin' && !isAdminCode) {
        return {
          ok: false,
          status: 401,
          message:
            'Ce compte administrateur requiert son mot de passe ou le code administrateur.',
        };
      }
    }

    if (rawCode) {
      if (isConfiguredAdminPasscode(rawCode)) {
        const updated = await repo.updateUserFields(existing.id, {
          role: 'admin',
        });
        if (updated) currentUser = updated;
        codeMessage = 'Accès administrateur activé.';
      } else {
        const redeemRes = await redeemTesterCode(
          existing.id,
          normalizedCode,
          email
        );
        if (!redeemRes.ok) {
          return {
            ok: false,
            status: redeemRes.status,
            message: redeemRes.message,
          };
        }
        codeMessage = redeemRes.message;
      }
    }

    const access = await getUserAccessSummary(currentUser.id, currentUser.role);
    return {
      ok: true,
      user: sanitizeUser(currentUser),
      access,
      codeMessage,
      isNewUser: false,
    };
  }

  // Nouvel utilisateur
  if (password && password.length < 8) {
    return {
      ok: false,
      status: 400,
      message:
        'Pour créer votre compte, le mot de passe doit contenir au moins 8 caractères.',
    };
  }

  if (!rawCode) {
    return {
      ok: false,
      status: 400,
      message:
        'Veuillez saisir votre code d’accès client ou testeur pour activer votre espace.',
    };
  }

  const isAdminCode = isConfiguredAdminPasscode(rawCode);
  if (!isAdminCode && !isClientMasterCode(normalizedCode, email)) {
    const codeRow = await repo.findTesterCodeByCode(normalizedCode);
    if (!codeRow) {
      return {
        ok: false,
        status: 404,
        message:
          'Code d’accès incorrect. Vérifiez le code fourni après votre commande ou votre code testeur.',
      };
    }
    if (codeRow.isUsed) {
      return {
        ok: false,
        status: 409,
        message: 'Ce code d’accès testeur a déjà été utilisé.',
      };
    }
  }

  const passwordHash = password ? await hashPassword(password) : '';
  const newUser = await repo.createUser({
    uid: `usr_${crypto.randomUUID()}`,
    email,
    passwordHash,
    role: isAdminCode ? 'admin' : 'user',
  });

  let codeMessage: string | null = null;
  if (isAdminCode) {
    codeMessage = 'Compte administrateur activé.';
  } else {
    const redeemRes = await redeemTesterCode(newUser.id, normalizedCode, email);
    if (!redeemRes.ok) {
      await repo.deleteUser(newUser.id);
      return {
        ok: false,
        status: redeemRes.status,
        message: redeemRes.message,
      };
    }
    codeMessage = redeemRes.message;
  }

  const access = await getUserAccessSummary(newUser.id, newUser.role);
  return {
    ok: true,
    user: sanitizeUser(newUser),
    access,
    codeMessage,
    isNewUser: true,
  };
}

export interface ProfilePayload {
  firstName: string;
  lastName: string;
  age: number;
  heightCm: number;
  weightKg: number;
  waistCm: number;
  activityLevel: string;
  sportFrequency: string;
  personalGoal: string;
  dietaryHalal: boolean;
  dietaryKosher: boolean;
  dietaryVegan: boolean;
  intoleranceLactose: boolean;
  intoleranceGluten: boolean;
  lipidsRatio: number;
}

export async function updateUserProfile(
  userId: number,
  data: ProfilePayload
): Promise<PublicUser> {
  const clampedLipids = Math.min(
    1.5,
    Math.max(1.0, Number(data.lipidsRatio) || 1.2)
  );
  const updated = await repo.updateUserFields(userId, {
    firstName: data.firstName.trim(),
    lastName: data.lastName.trim(),
    age: Math.round(data.age),
    heightCm: Number(data.heightCm),
    weightKg: Number(data.weightKg),
    waistCm: Number(data.waistCm),
    activityLevel: data.activityLevel,
    sportFrequency: data.sportFrequency,
    personalGoal: data.personalGoal,
    dietaryHalal: Boolean(data.dietaryHalal),
    dietaryKosher: Boolean(data.dietaryKosher),
    dietaryVegan: Boolean(data.dietaryVegan),
    intoleranceLactose: Boolean(data.intoleranceLactose),
    intoleranceGluten: Boolean(data.intoleranceGluten),
    lipidsRatio: clampedLipids,
    profileCompleted: true,
  });

  if (!updated) {
    throw new Error('Utilisateur introuvable.');
  }
  return sanitizeUser(updated);
}

export async function getUserAccessSummary(
  userId: number,
  role: string
): Promise<AccessSummary> {
  if (role === 'admin') {
    return {
      hasAccess: true,
      source: 'admin',
      status: 'active',
      expiresAt: null,
      cancelAtPeriodEnd: false,
      daysRemaining: 999,
      subscriptionId: null,
    };
  }

  const nowMs = Date.now();
  const subs = await repo.listSubscriptionsByUser(userId);

  for (const sub of subs) {
    if (
      sub.status === 'active' &&
      new Date(sub.currentPeriodEnd).getTime() <= nowMs
    ) {
      await repo.markSubscriptionExpired(sub.id);
      sub.status = 'expired';
    }
  }

  const activeSub = subs.find(
    (s) =>
      (s.source === 'client' || s.source === 'tester_code') &&
      s.status === 'active' &&
      new Date(s.currentPeriodEnd).getTime() > nowMs
  );

  if (activeSub) {
    if (activeSub.source === 'client') {
      return {
        hasAccess: true,
        source: 'client',
        status: activeSub.status,
        expiresAt: null,
        cancelAtPeriodEnd: false,
        daysRemaining: 999,
        subscriptionId: activeSub.id,
      };
    }

    const diffMs = new Date(activeSub.currentPeriodEnd).getTime() - nowMs;
    const daysRemaining = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    return {
      hasAccess: true,
      source: 'tester_code',
      status: activeSub.status,
      expiresAt: activeSub.currentPeriodEnd,
      cancelAtPeriodEnd: activeSub.cancelAtPeriodEnd,
      daysRemaining,
      subscriptionId: activeSub.id,
    };
  }

  const latestSub = subs.find((s) => s.source === 'tester_code');
  return {
    hasAccess: false,
    source: 'none',
    status: latestSub ? latestSub.status : 'inactive',
    expiresAt: latestSub ? latestSub.currentPeriodEnd : null,
    cancelAtPeriodEnd: latestSub ? latestSub.cancelAtPeriodEnd : false,
    daysRemaining: 0,
    subscriptionId: latestSub ? latestSub.id : null,
  };
}

export async function getAllUsersForAdmin() {
  const [allUsers, allSubs] = await Promise.all([
    repo.listAllUsers(),
    repo.listAllSubscriptions(),
  ]);
  const nowMs = Date.now();

  return allUsers.map((u) => {
    const userSubs = allSubs.filter((s) => s.userId === u.id);
    const active = userSubs.find(
      (s) =>
        (s.source === 'client' || s.source === 'tester_code') &&
        s.status === 'active' &&
        new Date(s.currentPeriodEnd).getTime() > nowMs
    );
    return {
      id: u.id,
      email: u.email,
      role: u.role,
      firstName: u.firstName,
      lastName: u.lastName,
      weightKg: u.weightKg,
      personalGoal: u.personalGoal,
      profileCompleted: u.profileCompleted,
      createdAt: u.createdAt,
      accessSource:
        u.role === 'admin' ? 'admin' : active ? active.source : 'none',
      accessStatus: u.role === 'admin' || active ? 'active' : 'inactive',
      accessExpiresAt:
        active && active.source === 'tester_code'
          ? active.currentPeriodEnd
          : null,
    };
  });
}

export async function updateUserRoleByAdmin(
  targetUserId: number,
  newRole: 'user' | 'admin'
): Promise<PublicUser | null> {
  const updated = await repo.updateUserFields(targetUserId, { role: newRole });
  return updated ? sanitizeUser(updated) : null;
}
