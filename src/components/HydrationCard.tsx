import React, { useState } from 'react';
import { Droplets, GlassWater, Minus, Plus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { HydrationSummary } from '../types';

interface HydrationCardProps {
  date: string;
  hydration: HydrationSummary;
  onUpdated: () => Promise<void> | void;
}

function formatLiters(ml: number): string {
  const liters = ml / 1000;
  return `${liters.toFixed(2).replace('.', ',')} L`;
}

export const HydrationCard: React.FC<HydrationCardProps> = ({
  date,
  hydration,
  onUpdated,
}) => {
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    waterGlasses,
    glassVolumeMl,
    consumedMl,
    targetMl,
    targetGlasses,
    weightKgUsed,
    trainingBonusMl,
  } = hydration;

  const pct =
    targetMl > 0 ? Math.min(100, Math.round((consumedMl / targetMl) * 100)) : 0;
  const remainingMl = Math.max(0, targetMl - consumedMl);
  const goalReached = consumedMl >= targetMl;

  const statusLabel = goalReached
    ? 'Objectif atteint'
    : pct >= 50
    ? 'En bonne voie'
    : 'À compléter';

  const statusClasses = goalReached
    ? 'text-emerald-700 dark:text-emerald-400'
    : pct >= 50
    ? 'text-sky-700 dark:text-sky-400'
    : 'text-amber-700 dark:text-amber-400';

  const updateHydration = async (payload: {
    delta?: number;
    waterGlasses?: number;
  }) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch('/api/daily-day/hydration', {
        method: 'POST',
        body: JSON.stringify({
          date,
          ...payload,
        }),
      });
      await onUpdated();
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Impossible de mettre à jour votre hydratation.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="hydration-heading"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-400">
              <Droplets className="h-4 w-4" />
              <span>Hydratation quotidienne</span>
            </span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
              ·
            </span>
            <span className={`font-semibold ${statusClasses}`}>
              {statusLabel}
            </span>
          </div>

          <h2
            id="hydration-heading"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 sm:text-xl"
          >
            <span className="font-mono-tabular">
              {formatLiters(consumedMl)}
            </span>{' '}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400 font-mono-tabular">
              / {formatLiters(targetMl)} ({waterGlasses} / {targetGlasses} verres
              de {glassVolumeMl} ml)
            </span>
          </h2>

          <p className="text-xs text-slate-600 dark:text-slate-400">
            Objectif calculé sur votre poids ({weightKgUsed} kg × 35 ml/kg
            {trainingBonusMl > 0
              ? ` + ${trainingBonusMl} ml jour d’entraînement`
              : ''}
            )
            {!goalReached &&
              ` · Il reste ${formatLiters(remainingMl)} aujourd’hui`}
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy || waterGlasses <= 0}
            onClick={() => updateHydration({ delta: -1 })}
            aria-label="Retirer un verre d'eau"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" />
            <span>1 verre</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => updateHydration({ delta: 1 })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-700 dark:bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 dark:hover:bg-sky-500 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+1 verre (250 ml)</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => updateHydration({ delta: 2 })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 px-3.5 py-2 text-xs font-semibold text-sky-900 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/60 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+2 verres (500 ml)</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
          <span>Progression : {pct}%</span>
          <span>{consumedMl} ml consommés</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full transition-all duration-200 ${
              goalReached
                ? 'bg-emerald-600 dark:bg-emerald-500'
                : 'bg-sky-600 dark:bg-sky-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Interactive Glass Grid */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {Array.from({ length: targetGlasses }, (_, idx) => {
          const glassNumber = idx + 1;
          const filled = glassNumber <= waterGlasses;
          return (
            <button
              key={glassNumber}
              type="button"
              disabled={busy}
              onClick={() =>
                updateHydration({
                  waterGlasses:
                    waterGlasses === glassNumber ? glassNumber - 1 : glassNumber,
                })
              }
              aria-label={`Définir l'hydratation à ${glassNumber} verre${
                glassNumber > 1 ? 's' : ''
              }`}
              aria-pressed={filled}
              title={`Verre ${glassNumber} (${glassNumber * glassVolumeMl} ml)`}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                filled
                  ? 'border-sky-600 dark:border-sky-500 bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 hover:border-sky-400 dark:hover:border-sky-600 hover:text-sky-600 dark:hover:text-sky-400'
              }`}
            >
              <GlassWater className="h-4 w-4" />
            </button>
          );
        })}
        {waterGlasses > targetGlasses && (
          <span className="ml-1 font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            +{waterGlasses - targetGlasses} verre
            {waterGlasses - targetGlasses > 1 ? 's' : ''} supplémentaire
            {waterGlasses - targetGlasses > 1 ? 's' : ''}
          </span>
        )}
      </div>

      {errorMsg && (
        <p className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-300">
          {errorMsg}
        </p>
      )}
    </section>
  );
};
