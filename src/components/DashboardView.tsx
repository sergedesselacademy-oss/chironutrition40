import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Coffee,
  Dumbbell,
  Eye,
  Hand,
  Info,
  Plus,
  Star,
  Trash2,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  DashboardData,
  HandCategory,
  MealRecord,
  SuggestionItem,
} from '../types';
import { HandComparisonModal } from './HandComparisonModal';
import { DashboardFaqSection } from './DashboardFaqSection';
import { HydrationCard } from './HydrationCard';
import { MacroDonutChart } from './MacroDonutChart';

interface DashboardViewProps {
  data: DashboardData;
  date: string;
  onDateChange: (nextDate: string) => void;
  onRefresh: () => void;
  onNavigateToMeals: () => void;
  onNavigateToHandScan: () => void;
}

const STATUS_BADGE: Record<
  'conforme' | 'insuffisant' | 'excedentaire',
  { label: string; classes: string }
> = {
  conforme: {
    label: 'Conforme',
    classes: 'text-emerald-700 dark:text-emerald-400',
  },
  insuffisant: {
    label: 'Insuffisant',
    classes: 'text-amber-700 dark:text-amber-400',
  },
  excedentaire: {
    label: 'Excédentaire',
    classes: 'text-red-700 dark:text-red-400',
  },
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  date,
  onDateChange,
  onRefresh,
  onNavigateToMeals,
  onNavigateToHandScan,
}) => {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [compareCategory, setCompareCategory] =
    useState<HandCategory>('protein');

  const openComparisonModal = (cat: HandCategory = 'protein') => {
    setCompareCategory(cat);
    setCompareModalOpen(true);
  };

  const toggleTrainingDay = async () => {
    setBusyAction('training');
    try {
      await apiFetch('/api/daily-day/training', {
        method: 'POST',
        body: JSON.stringify({
          date,
          isTrainingDay: !data.isTrainingDay,
        }),
      });
      await onRefresh();
    } finally {
      setBusyAction(null);
    }
  };

  const quickAddSuggestion = async (
    item: SuggestionItem,
    mealType: 'breakfast' | 'snack',
    isTrainingCarb = false
  ) => {
    setBusyAction(item.id);
    setFeedback(null);
    try {
      await apiFetch('/api/meals', {
        method: 'POST',
        body: JSON.stringify({
          date,
          mealType,
          title: item.title,
          items: [
            {
              name: item.title,
              estimatedGrams: 100,
              handEquivalent: 'Portion guidée',
              proteinG: item.proteinG,
              carbsG: item.carbsG,
              fatsG: item.fatsG,
            },
          ],
          proteinG: item.proteinG,
          carbsG: item.carbsG,
          fatsG: item.fatsG,
          veggiesPortions: 0,
        }),
      });
      if (isTrainingCarb) {
        await apiFetch('/api/daily-day/training', {
          method: 'POST',
          body: JSON.stringify({
            date,
            isTrainingDay: true,
            claimCarbBonus: true,
            trainingCarbChoice: item.title,
          }),
        });
      }
      setFeedback(`« ${item.title} » ajouté au journal du ${date}.`);
      await onRefresh();
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleFavorite = async (meal: MealRecord) => {
    const nextState = !meal.isFavorite;
    setBusyAction(`fav-${meal.id}`);
    setFeedback(null);
    try {
      await apiFetch(`/api/meals/${meal.id}/favorite`, {
        method: 'PATCH',
        body: JSON.stringify({ isFavorite: nextState }),
      });
      setFeedback(
        nextState
          ? `« ${meal.title} » ajouté à vos favoris.`
          : `« ${meal.title} » retiré de vos favoris.`
      );
      await onRefresh();
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteMeal = async (id: number) => {
    setBusyAction(`del-${id}`);
    try {
      await apiFetch(`/api/meals/${id}`, { method: 'DELETE' });
      await onRefresh();
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearCarryover = async () => {
    setBusyAction('clear-carryover');
    try {
      await apiFetch('/api/daily-day/clear-carryover', {
        method: 'POST',
        body: JSON.stringify({ date }),
      });
      await onRefresh();
    } finally {
      setBusyAction(null);
    }
  };

  const macroCards = [
    {
      key: 'protein',
      label: 'Protéines (2 g/kg)',
      consumed: data.consumed.proteinG,
      target: data.targets.proteinG,
      delta: data.deltas.proteinG,
      barColor: 'bg-emerald-700',
    },
    {
      key: 'carbs',
      label: data.isTrainingDay
        ? 'Glucides (2,5 g/kg + entraînement)'
        : 'Glucides (2,5 g/kg)',
      consumed: data.consumed.carbsG,
      target: data.targets.carbsG,
      delta: data.deltas.carbsG,
      barColor: 'bg-amber-600',
    },
    {
      key: 'fats',
      label: 'Lipides (1 – 1,5 g/kg)',
      consumed: data.consumed.fatsG,
      target: data.targets.fatsG,
      delta: data.deltas.fatsG,
      barColor: 'bg-sky-700',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Tableau de bord nutritionnel
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Suivi quotidien des apports, écarts et progression sur 7 jours.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 font-mono-tabular text-sm text-slate-900 dark:text-slate-100"
          />

          <button
            type="button"
            onClick={() => openComparisonModal('protein')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Eye className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <span>Comparatifs visuels</span>
          </button>

          <button
            type="button"
            disabled={busyAction === 'training'}
            onClick={toggleTrainingDay}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
              data.isTrainingDay
                ? 'border-sky-600 dark:border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-200'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Dumbbell className="h-4 w-4" />
            <span>
              {data.isTrainingDay
                ? 'Jour d’entraînement actif (+25 g glucides)'
                : 'Marquer jour d’entraînement'}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm font-medium text-emerald-900 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      {/* Alerts Section */}
      {data.alerts.length > 0 && (
        <div className="space-y-3">
          {data.alerts.map((alert) => (
            <div
              key={alert.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                alert.severity === 'danger'
                  ? 'border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-200'
                  : alert.severity === 'warning'
                  ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
                  : 'border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/40 text-sky-950 dark:text-sky-200'
              }`}
            >
              <div className="flex items-start gap-3">
                {alert.severity === 'info' ? (
                  <Info className="h-5 w-5 shrink-0 mt-0.5 text-sky-700 dark:text-sky-400" />
                ) : (
                  <AlertTriangle
                    className={`h-5 w-5 shrink-0 mt-0.5 ${
                      alert.severity === 'danger'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  />
                )}
                <div>
                  <p className="text-sm font-semibold">{alert.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed">
                    {alert.message}
                  </p>
                </div>
              </div>
              {alert.id === 'protein-carryover' && (
                <button
                  type="button"
                  onClick={handleClearCarryover}
                  disabled={busyAction === 'clear-carryover'}
                  className="shrink-0 rounded-xl border border-red-300 dark:border-red-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-red-900 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-950/60 cursor-pointer"
                >
                  Marquer comme corrigé
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Daily Targets & Progress */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {macroCards.map((m) => {
          const pct =
            m.target > 0 ? Math.min(100, Math.round((m.consumed / m.target) * 100)) : 0;
          const status =
            m.consumed < m.target * 0.85
              ? 'Insuffisant'
              : m.consumed > m.target * 1.15
              ? 'Excédentaire'
              : 'Conforme';
          return (
            <div
              key={m.key}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-400">{m.label}</span>
                <span
                  className={`font-semibold ${
                    status === 'Conforme'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : status === 'Insuffisant'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {status}
                </span>
              </div>

              <div className="flex items-baseline justify-between">
                <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {Math.round(m.consumed)} g
                  <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                    {' '}
                    / {m.target} g
                  </span>
                </p>
                <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  {m.delta >= 0 ? `+${m.delta} g` : `${m.delta} g`}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full ${m.barColor} transition-all duration-200`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </section>

      {/* Macro Distribution Donut Chart vs Targets */}
      <MacroDonutChart
        consumed={data.consumed}
        targets={data.targets}
        deltas={data.deltas}
        isTrainingDay={data.isTrainingDay}
        onNavigateToMeals={onNavigateToMeals}
      />

      {/* Daily Hydration Tracking */}
      <HydrationCard
        date={date}
        hydration={data.hydration}
        onUpdated={onRefresh}
      />

      {/* Daily Protein Deficit Snack Recommendation */}
      {data.proteinDeficitSnackPlan && (
        <section className="rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Coffee className="h-4 w-4" />
                <span>
                  Déficit protéique du jour : {data.proteinDeficitSnackPlan.missingProteinG} g manquants
                </span>
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 sm:text-xl">
                Collation protéinée pour matcher votre ration quotidienne
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl">
                {data.proteinDeficitSnackPlan.reason}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/35 p-4 lg:min-w-[340px] space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                    Recommandation principale · {data.proteinDeficitSnackPlan.primaryRecommendation.doseLabel}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                    {data.proteinDeficitSnackPlan.primaryRecommendation.title}
                  </p>
                </div>
                <span className="font-mono-tabular text-sm font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                  +{data.proteinDeficitSnackPlan.primaryRecommendation.proteinG} g
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {data.proteinDeficitSnackPlan.primaryRecommendation.description}
              </p>
              <button
                type="button"
                disabled={busyAction === data.proteinDeficitSnackPlan.primaryRecommendation.id}
                onClick={() =>
                  quickAddSuggestion(
                    data.proteinDeficitSnackPlan!.primaryRecommendation,
                    'snack'
                  )
                }
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {busyAction === data.proteinDeficitSnackPlan.primaryRecommendation.id
                    ? 'Ajout…'
                    : 'Ajouter cette collation au journal'}
                </span>
              </button>
            </div>
          </div>

          {data.proteinDeficitSnackPlan.alternatives.length > 0 && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Autres équivalents compatibles avec votre profil alimentaire :
              </p>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {data.proteinDeficitSnackPlan.alternatives.map((alt) => (
                  <div
                    key={alt.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5"
                  >
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {alt.tags.join(' · ')}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {alt.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {alt.description}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-2.5">
                      <span className="font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        +{alt.proteinG} g prot.
                      </span>
                      <button
                        type="button"
                        disabled={busyAction === alt.id}
                        onClick={() => quickAddSuggestion(alt, 'snack')}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-emerald-500 cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{busyAction === alt.id ? 'Ajout…' : 'Ajouter'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Next Meal Suggestion + Quick Actions */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Recommandation personnalisée pour le repas suivant
          </p>
          <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            {data.nextMealSuggestion}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            Répartition glucidique : Petit-déj {data.targets.mealDistribution.breakfast.carbsG} g · Déjeuner {data.targets.mealDistribution.lunch.carbsG} g · Dîner (principal) {data.targets.mealDistribution.dinner.carbsG} g
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onNavigateToMeals}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
          >
            <Utensils className="h-4 w-4" />
            <span>Photographier un repas</span>
          </button>
          <button
            type="button"
            onClick={onNavigateToHandScan}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            Calibrer ma main
          </button>
        </div>
      </section>

      {/* Training Day Carb Bonus Section */}
      {data.isTrainingDay && (
        <section className="rounded-2xl border border-sky-200 dark:border-sky-800/70 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Complément glucidique jour d’entraînement (+20 à 30 g)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Propositions simples et digestes autour de votre séance.
              </p>
            </div>
            {data.dailyDay?.trainingCarbBonusClaimed && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Complément validé ({data.dailyDay.trainingCarbChoice})
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.trainingCarbBoosters.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-3">
                  <span className="font-mono-tabular text-xs font-semibold text-sky-800 dark:text-sky-300">
                    +{item.carbsG} g glucides
                  </span>
                  <button
                    type="button"
                    disabled={busyAction === item.id}
                    onClick={() => quickAddSuggestion(item, 'snack', true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-emerald-500 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Ajouter</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Meals History + 7-Day Progression */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Logged Meals History */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Historique des repas du {date}
            </h2>
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {data.consumed.calories} kcal au total
            </span>
          </div>

          {data.meals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-8 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Aucun repas enregistré pour cette journée.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Photographiez votre prochain repas ou ajoutez un petit-déjeuner
                ci-dessous.
              </p>
              <button
                type="button"
                onClick={onNavigateToMeals}
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500 cursor-pointer"
              >
                Enregistrer un repas
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.meals.map((meal) => {
                const badge = STATUS_BADGE[meal.status] || STATUS_BADGE.conforme;
                return (
                  <div
                    key={meal.id}
                    className="flex items-start justify-between gap-3 py-3.5"
                  >
                    <div className="flex items-start gap-3">
                      {meal.photoDataUrl ? (
                        <img
                          src={meal.photoDataUrl}
                          alt={meal.title}
                          className="h-14 w-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                          <Utensils className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-medium text-slate-500 dark:text-slate-400">
                            {meal.mealType === 'breakfast'
                              ? 'Petit-déjeuner'
                              : meal.mealType === 'lunch'
                              ? 'Déjeuner'
                              : meal.mealType === 'dinner'
                              ? 'Dîner'
                              : 'Collation'}
                          </span>
                          <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
                          <span className={`font-semibold ${badge.classes}`}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {meal.title}
                        </p>
                        <p className="mt-0.5 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                          P {Math.round(meal.proteinG)} g · G{' '}
                          {Math.round(meal.carbsG)} g · L {Math.round(meal.fatsG)} g ·{' '}
                          {Math.round(meal.calories)} kcal
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(meal)}
                        disabled={busyAction === `fav-${meal.id}`}
                        className={`p-2 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                          meal.isFavorite
                            ? 'text-amber-500 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                            : 'text-slate-400 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        aria-label={
                          meal.isFavorite
                            ? 'Retirer des favoris'
                            : 'Marquer comme favori'
                        }
                        aria-pressed={meal.isFavorite}
                        title={
                          meal.isFavorite
                            ? 'Retirer des favoris'
                            : 'Marquer comme favori'
                        }
                      >
                        <Star
                          className={`h-4 w-4 ${
                            meal.isFavorite ? 'fill-current' : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteMeal(meal.id)}
                        disabled={busyAction === `del-${meal.id}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                        aria-label="Supprimer le repas"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 7-Day Progression */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Progression sur 7 jours
            </h2>
            <TrendingUp className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4 border-b border-slate-100 dark:border-slate-800 pb-3">
            {data.progression7Days.map((day) => {
              const pPct =
                day.proteinTargetG > 0
                  ? Math.min(100, Math.round((day.proteinG / day.proteinTargetG) * 100))
                  : 0;
              const shortDay = new Date(`${day.date}T12:00:00Z`).toLocaleDateString(
                'fr-FR',
                { weekday: 'short' }
              );
              return (
                <div
                  key={day.date}
                  className="flex flex-col items-center justify-end h-full gap-1.5"
                >
                  <span className="font-mono-tabular text-[11px] text-slate-600 dark:text-slate-400">
                    {day.proteinG}g
                  </span>
                  <div className="w-full max-w-[32px] h-28 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-end">
                    <div
                      className={`w-full transition-all duration-200 ${
                        day.date === date ? 'bg-emerald-700 dark:bg-emerald-500' : 'bg-emerald-500/75 dark:bg-emerald-600/60'
                      }`}
                      style={{ height: `${Math.max(4, pPct)}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {shortDay}
                  </span>
                  <span className="text-[10px] font-mono-tabular text-sky-700 dark:text-sky-400 h-3">
                    {day.isTrainingDay ? 'Sport' : ''}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 font-medium">Jour</th>
                  <th className="py-2 font-medium text-right">Prot.</th>
                  <th className="py-2 font-medium text-right">Gluc.</th>
                  <th className="py-2 font-medium text-right">Lip.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono-tabular">
                {data.progression7Days.map((day) => (
                  <tr key={day.date}>
                    <td className="py-2 font-sans text-slate-700 dark:text-slate-300">
                      {day.date.slice(5)}{' '}
                      {day.isTrainingDay && (
                        <span className="text-sky-700 dark:text-sky-400 font-medium">· Sport</span>
                      )}
                    </td>
                    <td className="py-2 text-right text-slate-900 dark:text-slate-100">
                      {day.proteinG}/{day.proteinTargetG}g
                    </td>
                    <td className="py-2 text-right text-slate-900 dark:text-slate-100">
                      {day.carbsG}/{day.carbsTargetG}g
                    </td>
                    <td className="py-2 text-right text-slate-900 dark:text-slate-100">
                      {day.fatsG}/{day.fatsTargetG}g
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Educational Hand-Portion Guide Based on Profile */}
      {data.handEducation && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <BookOpen className="h-4 w-4" />
                <span>Éducation nutritionnelle personnalisée</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 sm:text-xl">
                Comprendre vos portions à la main selon votre profil
              </h2>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {data.handEducation.profileSummary}
              </p>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-3xl">
                {data.handEducation.goalInsight}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => openComparisonModal('protein')}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <Eye className="h-4 w-4" />
                <span>Voir les comparatifs visuels</span>
              </button>

              {data.handEducation.calibratedCategoriesCount < 4 && (
                <button
                  type="button"
                  onClick={onNavigateToHandScan}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Hand className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <span>
                    Calibrer mes repères ({data.handEducation.calibratedCategoriesCount}/4)
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.handEducation.cards.map((card) => (
              <div
                key={card.category}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {card.macroLabel}
                    </span>
                    <span className="font-mono-tabular text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      {card.portionCountLabel}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {card.gestureName}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {card.whyThisPortion}
                  </p>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-700 pt-2.5 space-y-2">
                  <p className="text-xs text-slate-600 dark:text-slate-400">{card.foodExamples}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      {card.isCalibrated
                        ? `Base calibrée : ~${card.portionGramsRef} g / portion`
                        : `Base indicative : ~${card.portionGramsRef} g / portion`}
                    </p>
                    <button
                      type="button"
                      onClick={() => openComparisonModal(card.category)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Comparer en image</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Points clés pour votre quotidien
            </p>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {data.handEducation.keyTakeaways.map((tip, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                    0{i + 1}.
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Breakfast >= 30g Protein Combos */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Idées de petit-déjeuner (minimum 30 g de protéines)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Combinaisons automatiquement filtrées selon vos exclusions
            alimentaires.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {data.breakfastCombos.map((combo) => (
            <div
              key={combo.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4"
            >
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {combo.tags.join(' · ')}
                </p>
                <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {combo.title}
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                  {combo.description}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-3">
                <span className="font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  P {combo.proteinG}g · G {combo.carbsG}g · L {combo.fatsG}g
                </span>
                <button
                  type="button"
                  disabled={busyAction === combo.id}
                  onClick={() => quickAddSuggestion(combo, 'breakfast')}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-emerald-500 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Ajouter</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <DashboardFaqSection
        targets={data.targets}
        onNavigateToHandScan={onNavigateToHandScan}
      />

      <HandComparisonModal
        isOpen={compareModalOpen}
        initialCategory={compareCategory}
        educationCards={data.handEducation?.cards}
        onClose={() => setCompareModalOpen(false)}
        onNavigateToHandScan={onNavigateToHandScan}
      />
    </div>
  );
};
