import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Coffee,
  Hand,
  LayoutDashboard,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Star,
  User,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { apiFetch, getAuthToken } from './lib/api';
import type { DailyTargets, DashboardData, SuggestionItem, UserProfile } from './types';
import { LandingView } from './components/LandingView';
import { ProfileOnboardingView } from './components/ProfileOnboardingView';
import { AccessRequiredView } from './components/AccessRequiredView';
import { HandScannerView } from './components/HandScannerView';
import { MealLoggerView } from './components/MealLoggerView';
import { DashboardView } from './components/DashboardView';
import { FavoritesView } from './components/FavoritesView';
import { AdminView } from './components/AdminView';
import { ThemeToggleButton } from './components/ThemeToggleButton';

type AppTab =
  | 'dashboard'
  | 'hand'
  | 'meals'
  | 'favorites'
  | 'snacks'
  | 'profile'
  | 'admin';

const FALLBACK_TARGETS: DailyTargets = {
  proteinG: 140,
  baseCarbsG: 175,
  trainingCarbBonusG: 0,
  carbsG: 175,
  fatsG: 84,
  fatsMinG: 70,
  fatsMaxG: 105,
  calories: 2016,
  mealDistribution: {
    breakfast: { minProteinG: 30, carbsG: 44, fatsG: 25 },
    lunch: { proteinG: 55, carbsG: 53, fatsG: 30 },
    dinner: { proteinG: 55, carbsG: 78, fatsG: 29 },
  },
};

function buildLocalDashboardFallback(
  date: string,
  profile: UserProfile | null
): DashboardData {
  const weightKg = profile?.weightKg || 75;
  const lipidsRatio = profile?.lipidsRatio || 1.2;
  const proteinG = Math.round(weightKg * 2);
  const carbsG = Math.round(weightKg * 2.5);
  const fatsG = Math.round(weightKg * lipidsRatio);
  const targets: DailyTargets = {
    proteinG,
    baseCarbsG: carbsG,
    trainingCarbBonusG: 0,
    carbsG,
    fatsG,
    fatsMinG: Math.round(weightKg * 1.0),
    fatsMaxG: Math.round(weightKg * 1.5),
    calories: proteinG * 4 + carbsG * 4 + fatsG * 9,
    mealDistribution: {
      breakfast: {
        minProteinG: 30,
        carbsG: Math.round(carbsG * 0.25),
        fatsG: Math.round(fatsG * 0.3),
      },
      lunch: {
        proteinG: Math.max(30, Math.round((proteinG - 30) / 2)),
        carbsG: Math.round(carbsG * 0.3),
        fatsG: Math.round(fatsG * 0.35),
      },
      dinner: {
        proteinG: Math.max(30, proteinG - 30 - Math.max(30, Math.round((proteinG - 30) / 2))),
        carbsG: Math.round(carbsG * 0.45),
        fatsG: Math.round(fatsG * 0.35),
      },
    },
  };
  const targetMl = Math.round(weightKg * 35);
  return {
    date,
    isTrainingDay: false,
    dailyDay: null,
    targets,
    hydration: {
      waterGlasses: 0,
      glassVolumeMl: 250,
      consumedMl: 0,
      targetMl,
      targetGlasses: Math.ceil(targetMl / 250),
      weightKgUsed: weightKg,
      trainingBonusMl: 0,
    },
    consumed: {
      proteinG: 0,
      carbsG: 0,
      fatsG: 0,
      veggiesPortions: 0,
      calories: 0,
    },
    deltas: {
      proteinG: -targets.proteinG,
      carbsG: -targets.carbsG,
      fatsG: -targets.fatsG,
    },
    meals: [],
    alerts: [],
    progression7Days: [],
    breakfastCombos: [],
    trainingCarbBoosters: [],
    proteinSnacks: [],
    nextMealSuggestion: 'Petit-déjeuner protéiné (30 g min.)',
    handEducation: {
      profileSummary: `${weightKg} kg · suivi personnalisé`,
      goalInsight: 'Vos repères visuels s’ajustent à votre gabarit.',
      cards: [],
      keyTakeaways: [],
      calibratedCategoriesCount: 0,
    },
    proteinDeficitSnackPlan: null,
  };
}

const SnacksCatalogView: React.FC<{
  date: string;
  snacks: SuggestionItem[];
  onAdded: () => void;
}> = ({ date, snacks, onAdded }) => {
  const [addingId, setAddingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAdd = async (snack: SuggestionItem) => {
    setAddingId(snack.id);
    setToast(null);
    try {
      await apiFetch('/api/meals', {
        method: 'POST',
        body: JSON.stringify({
          date,
          mealType: 'snack',
          title: snack.title,
          items: [
            {
              name: snack.title,
              estimatedGrams: 100,
              handEquivalent: 'Collation protéinée',
              proteinG: snack.proteinG,
              carbsG: snack.carbsG,
              fatsG: snack.fatsG,
            },
          ],
          proteinG: snack.proteinG,
          carbsG: snack.carbsG,
          fatsG: snack.fatsG,
          veggiesPortions: 0,
        }),
      });
      setToast(`« ${snack.title} » ajouté à votre journée.`);
      onAdded();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de l’ajout de la collation.');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Collations et compléments protéinés
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
          Liste sélectionnable en cas de faim, automatiquement filtrée selon vos
          préférences et intolérances alimentaires.
        </p>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 p-3.5 text-sm font-medium text-emerald-900 dark:text-emerald-200">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 p-3.5 text-sm text-red-800 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {snacks.map((snack) => (
          <div
            key={snack.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
          >
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {snack.tags.join(' · ')}
              </p>
              <h2 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {snack.title}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {snack.description}
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
              <span className="font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                P {snack.proteinG}g · G {snack.carbsG}g · L {snack.fatsG}g
              </span>
              <button
                type="button"
                disabled={addingId === snack.id}
                onClick={() => handleAdd(snack)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{addingId === snack.id ? 'Ajout…' : 'Consommer'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AuthenticatedApp: React.FC = () => {
  const {
    authenticated,
    profile,
    access,
    targets,
    proteinSnacks,
    loading,
    testerCodeNotice,
    clearTesterCodeNotice,
    logout,
    refreshMe,
  } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [tabInitialized, setTabInitialized] = useState(false);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);

  const hasFullAccess = Boolean(access?.hasAccess);

  useEffect(() => {
    if (!loading && authenticated && !tabInitialized) {
      setActiveTab('dashboard');
      setTabInitialized(true);
    }
    if (!authenticated && tabInitialized) {
      setTabInitialized(false);
    }
  }, [loading, authenticated, tabInitialized]);

  const loadDashboard = useCallback(async () => {
    if (!hasFullAccess || !profile?.profileCompleted) return;
    setDashLoading(true);
    setDashError(null);
    try {
      const data = await apiFetch<DashboardData>(
        `/api/dashboard?date=${encodeURIComponent(date)}`
      );
      setDashboardData(data);
    } catch (err: any) {
      if (!getAuthToken()) {
        setDashboardData(buildLocalDashboardFallback(date, profile));
      } else {
        setDashError(
          err?.message ||
            'Impossible de charger le tableau de bord depuis le serveur.'
        );
      }
    } finally {
      setDashLoading(false);
    }
  }, [hasFullAccess, profile, date]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600 dark:text-slate-300">
          <RefreshCw className="h-5 w-5 animate-spin text-emerald-700 dark:text-emerald-400" />
          <span>Chargement de votre espace CHIRONUTRITION…</span>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return <LandingView />;
  }

  const mustCompleteProfile = profile && !profile.profileCompleted;
  const isAdmin = profile?.role === 'admin';
  const activeTargets = dashboardData?.targets ?? targets ?? FALLBACK_TARGETS;
  const activeSnacks = dashboardData?.proteinSnacks ?? proteinSnacks;

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'dashboard', label: 'Tableau' },
    { id: 'hand', label: 'Scan Main' },
    { id: 'meals', label: 'Repas' },
    { id: 'favorites', label: 'Mes Favoris' },
    { id: 'snacks', label: 'Collations' },
    { id: 'profile', label: 'Profil' },
    ...(isAdmin ? [{ id: 'admin' as AppTab, label: 'Admin' }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 md:pb-8 transition-colors duration-150">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 py-3 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            CHIRONUTRITION
          </button>

          {!mustCompleteProfile && (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeTab === item.id
                      ? 'font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-8 decoration-2'
                      : 'hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggleButton />
            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {testerCodeNotice && (
          <div className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-sm text-emerald-950 dark:text-emerald-200">
            <span>{testerCodeNotice}</span>
            <button
              type="button"
              onClick={clearTesterCodeNotice}
              className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 underline underline-offset-2 hover:text-emerald-950 dark:hover:text-white cursor-pointer shrink-0"
            >
              Fermer
            </button>
          </div>
        )}
        {mustCompleteProfile ? (
          <ProfileOnboardingView
            onSaved={() => {
              setActiveTab('dashboard');
            }}
          />
        ) : activeTab === 'profile' ? (
          <ProfileOnboardingView onSaved={() => {}} />
        ) : activeTab === 'admin' && isAdmin ? (
          <AdminView />
        ) : !hasFullAccess ? (
          <AccessRequiredView
            onBackToProfile={() => setActiveTab('profile')}
          />
        ) : activeTab === 'hand' ? (
          <HandScannerView />
        ) : activeTab === 'meals' ? (
          <MealLoggerView
            date={date}
            targets={activeTargets}
            proteinSnacks={activeSnacks}
            onMealSaved={async () => {
              await refreshMe();
              await loadDashboard();
            }}
          />
        ) : activeTab === 'favorites' ? (
          <FavoritesView
            date={date}
            onMealChanged={async () => {
              await refreshMe();
              await loadDashboard();
            }}
            onNavigateToMeals={() => setActiveTab('meals')}
            onNavigateToDashboard={() => setActiveTab('dashboard')}
          />
        ) : activeTab === 'snacks' ? (
          <SnacksCatalogView
            date={date}
            snacks={activeSnacks}
            onAdded={async () => {
              await refreshMe();
              await loadDashboard();
            }}
          />
        ) : dashError ? (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-6 space-y-4">
            <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
              {dashError}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={loadDashboard}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Réessayer</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('hand')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Hand className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Ouvrir le Scan Main</span>
              </button>
            </div>
          </div>
        ) : dashLoading || !dashboardData ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <RefreshCw className="h-4 w-4 animate-spin text-emerald-700 dark:text-emerald-400" />
            <span>Calcul de vos objectifs et chargement du tableau de bord…</span>
          </div>
        ) : (
          <DashboardView
            data={dashboardData}
            date={date}
            onDateChange={setDate}
            onRefresh={loadDashboard}
            onNavigateToMeals={() => setActiveTab('meals')}
            onNavigateToHandScan={() => setActiveTab('hand')}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone, <= 15% height) */}
      {!mustCompleteProfile && (
        <nav className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-6 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md h-16 md:hidden">
          {[
            { id: 'dashboard' as AppTab, label: 'Tableau', icon: LayoutDashboard },
            { id: 'hand' as AppTab, label: 'Main', icon: Hand },
            { id: 'meals' as AppTab, label: 'Repas', icon: Camera },
            { id: 'favorites' as AppTab, label: 'Favoris', icon: Star },
            { id: 'snacks' as AppTab, label: 'Collations', icon: Coffee },
            {
              id: (isAdmin ? 'admin' : 'profile') as AppTab,
              label: isAdmin ? 'Admin' : 'Profil',
              icon: isAdmin ? Shield : User,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AuthenticatedApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
