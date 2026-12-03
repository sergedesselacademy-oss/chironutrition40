import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Plus,
  RefreshCw,
  Search,
  Star,
  Utensils,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { MealFoodItem, MealRecord } from '../types';

interface FavoritesViewProps {
  date: string;
  onMealChanged: () => Promise<void> | void;
  onNavigateToMeals: () => void;
  onNavigateToDashboard: () => void;
}

type FilterType = 'all' | 'breakfast' | 'lunch' | 'dinner' | 'snack';

const MEAL_TYPE_LABELS: Record<MealRecord['mealType'], string> = {
  breakfast: 'Petit-déjeuner',
  lunch: 'Déjeuner',
  dinner: 'Dîner',
  snack: 'Collation',
};

const FILTER_OPTIONS: Array<{ id: FilterType; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'breakfast', label: 'Petit-déjeuner' },
  { id: 'lunch', label: 'Déjeuner' },
  { id: 'dinner', label: 'Dîner' },
  { id: 'snack', label: 'Collation' },
];

function parseMealItems(itemsJson: string): MealFoodItem[] {
  try {
    const parsed = JSON.parse(itemsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  date,
  onMealChanged,
  onNavigateToMeals,
  onNavigateToDashboard,
}) => {
  const [favorites, setFavorites] = useState<MealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<FilterType>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadFavorites = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ meals: MealRecord[] }>('/api/meals/favorites');
      setFavorites(Array.isArray(res.meals) ? res.meals : []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de charger vos repas favoris.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const handleUnfavorite = async (meal: MealRecord) => {
    setBusyId(`unfav-${meal.id}`);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/meals/${meal.id}/favorite`, {
        method: 'PATCH',
        body: JSON.stringify({ isFavorite: false }),
      });
      setFavorites((prev) => prev.filter((m) => m.id !== meal.id));
      setFeedback(`« ${meal.title} » retiré de vos favoris.`);
      await onMealChanged();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la mise à jour du favori.');
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickLogFavorite = async (meal: MealRecord) => {
    setBusyId(`log-${meal.id}`);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const parsedItems = parseMealItems(meal.itemsJson);
      await apiFetch('/api/meals', {
        method: 'POST',
        body: JSON.stringify({
          date,
          mealType: meal.mealType,
          title: meal.title,
          items:
            parsedItems.length > 0
              ? parsedItems
              : [
                  {
                    name: meal.title,
                    estimatedGrams: 100,
                    handEquivalent: 'Repas favori',
                    proteinG: meal.proteinG,
                    carbsG: meal.carbsG,
                    fatsG: meal.fatsG,
                  },
                ],
          proteinG: meal.proteinG,
          carbsG: meal.carbsG,
          fatsG: meal.fatsG,
          veggiesPortions: meal.veggiesPortions,
          calories: meal.calories,
          photoDataUrl: meal.photoDataUrl,
          aiConfidenceNote: meal.aiConfidenceNote,
          isFavorite: false,
        }),
      });
      setFeedback(`« ${meal.title} » ajouté à votre journal du ${date}.`);
      await onMealChanged();
    } catch (err: any) {
      const msg = String(err?.message || '');
      setErrorMsg(msg || 'Erreur lors de l’ajout du repas.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredFavorites = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return favorites.filter((meal) => {
      if (typeFilter !== 'all' && meal.mealType !== typeFilter) {
        return false;
      }
      if (!query) return true;
      const itemsText = parseMealItems(meal.itemsJson)
        .map((item) => item.name.toLowerCase())
        .join(' ');
      return (
        meal.title.toLowerCase().includes(query) || itemsText.includes(query)
      );
    });
  }, [favorites, searchQuery, typeFilter]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const addButtonLabel =
    date === todayIso ? 'Ajouter aujourd’hui' : `Ajouter au ${date}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Mes Favoris
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Retrouvez vos repas marqués en favoris dans l’historique et
            réenregistrez-les en un clic pour le {date}.
          </p>
        </div>

        <button
          type="button"
          onClick={loadFavorites}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          <span>Actualiser</span>
        </button>
      </div>

      {feedback && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 p-3.5 text-sm font-medium text-emerald-900 dark:text-emerald-200">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={onNavigateToDashboard}
            className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 underline underline-offset-2 hover:text-emerald-950 dark:hover:text-white cursor-pointer"
          >
            Voir le tableau de bord
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 p-3.5 text-sm text-red-800 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Search and meal-type filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par titre ou aliment…"
            aria-label="Rechercher un repas favori"
            className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1"
          role="group"
          aria-label="Filtrer par type de repas"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = typeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-3 h-5 w-48 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-4 h-12 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
            </div>
          ))}
        </div>
      ) : favorites.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
            <Star className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Aucun repas favori pour le moment
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Dans l&apos;historique du tableau de bord, cliquez sur l&apos;étoile
            à côté d&apos;un repas pour le retrouver ici et l&apos;ajouter en un
            clic les jours suivants.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNavigateToDashboard}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              <span>Aller à l&apos;historique</span>
            </button>
            <button
              type="button"
              onClick={onNavigateToMeals}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500 cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              <span>Enregistrer un repas</span>
            </button>
          </div>
        </div>
      ) : filteredFavorites.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Aucun favori ne correspond à votre recherche ou au filtre sélectionné.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setTypeFilter('all');
            }}
            className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-2 cursor-pointer"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredFavorites.map((meal) => {
            const parsedItems = parseMealItems(meal.itemsJson);
            const itemsSummary = parsedItems
              .slice(0, 3)
              .map((item) =>
                item.estimatedGrams
                  ? `${item.name} (${Math.round(item.estimatedGrams)} g)`
                  : item.name
              )
              .join(', ');
            const remainingItems = Math.max(0, parsedItems.length - 3);

            return (
              <article
                key={meal.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {meal.photoDataUrl ? (
                        <img
                          src={meal.photoDataUrl}
                          alt={meal.title}
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                          <Utensils className="h-5 w-5" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>
                            {MEAL_TYPE_LABELS[meal.mealType] || meal.mealType}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{meal.date}</span>
                        </div>
                        <h2 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {meal.title}
                        </h2>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleUnfavorite(meal)}
                      disabled={busyId === `unfav-${meal.id}`}
                      aria-label="Retirer des favoris"
                      aria-pressed="true"
                      title="Retirer des favoris"
                      className="p-2 rounded-lg text-amber-500 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Star className="h-4 w-4 fill-current" />
                    </button>
                  </div>

                  {itemsSummary && (
                    <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {itemsSummary}
                      {remainingItems > 0 ? ` (+${remainingItems})` : ''}
                    </p>
                  )}
                </div>

                <div className="mt-5 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <div className="flex items-center justify-between font-mono-tabular text-xs">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      P {Math.round(meal.proteinG)}g · G{' '}
                      {Math.round(meal.carbsG)}g · L {Math.round(meal.fatsG)}g
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {Math.round(meal.calories)} kcal
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQuickLogFavorite(meal)}
                    disabled={busyId === `log-${meal.id}`}
                    className="inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {busyId === `log-${meal.id}` ? 'Ajout…' : addButtonLabel}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
