import React, { useMemo, useState } from 'react';
import {
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { Utensils } from 'lucide-react';
import type { DashboardData } from '../types';

interface MacroDonutChartProps {
  consumed: DashboardData['consumed'];
  targets: DashboardData['targets'];
  deltas: DashboardData['deltas'];
  isTrainingDay: boolean;
  onNavigateToMeals: () => void;
}

type DisplayUnit = 'grams' | 'kcal';

interface DonutSlice {
  key: string;
  name: string;
  ring: 'Consommé' | 'Objectif';
  value: number;
  targetValue: number;
  consumedValue: number;
  sharePct: number;
  targetSharePct: number;
  fill: string;
  fillOpacity?: number;
  isPlaceholder?: boolean;
}

const MACRO_COLORS = {
  protein: '#059669',
  carbs: '#d97706',
  fats: '#0284c7',
};

const MacroTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: DonutSlice }>;
  unit: DisplayUnit;
}> = ({ active, payload, unit }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item || item.isPlaceholder) return null;

  const unitLabel = unit === 'grams' ? 'g' : 'kcal';
  const attainment =
    item.targetValue > 0
      ? Math.round((item.consumedValue / item.targetValue) * 100)
      : 0;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 shadow-md text-xs space-y-1">
      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
        <span
          className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
          style={{ backgroundColor: item.fill }}
        />
        <span>
          {item.name} ({item.ring})
        </span>
      </div>
      <p className="font-mono-tabular text-slate-700 dark:text-slate-300">
        Consommé : {Math.round(item.consumedValue)} {unitLabel} ({item.sharePct}%)
      </p>
      <p className="font-mono-tabular text-slate-500 dark:text-slate-400">
        Objectif : {Math.round(item.targetValue)} {unitLabel} ({item.targetSharePct}%) · {attainment}% atteint
      </p>
    </div>
  );
};

export const MacroDonutChart: React.FC<MacroDonutChartProps> = ({
  consumed,
  targets,
  deltas,
  isTrainingDay,
  onNavigateToMeals,
}) => {
  const [unit, setUnit] = useState<DisplayUnit>('grams');

  const macroRows = useMemo(() => {
    const raw = [
      {
        key: 'protein',
        name: 'Protéines',
        ratioHint: '2 g/kg',
        color: MACRO_COLORS.protein,
        dotClass: 'bg-emerald-600',
        consumedG: Math.max(0, consumed.proteinG),
        targetG: Math.max(0, targets.proteinG),
        deltaG: deltas.proteinG,
        kcalFactor: 4,
      },
      {
        key: 'carbs',
        name: 'Glucides',
        ratioHint: isTrainingDay ? '2,5 g/kg + sport' : '2,5 g/kg',
        color: MACRO_COLORS.carbs,
        dotClass: 'bg-amber-600',
        consumedG: Math.max(0, consumed.carbsG),
        targetG: Math.max(0, targets.carbsG),
        deltaG: deltas.carbsG,
        kcalFactor: 4,
      },
      {
        key: 'fats',
        name: 'Lipides',
        ratioHint: '1 – 1,5 g/kg',
        color: MACRO_COLORS.fats,
        dotClass: 'bg-sky-600',
        consumedG: Math.max(0, consumed.fatsG),
        targetG: Math.max(0, targets.fatsG),
        deltaG: deltas.fatsG,
        kcalFactor: 9,
      },
    ];

    const totalConsumedG = raw.reduce((sum, m) => sum + m.consumedG, 0);
    const totalTargetG = raw.reduce((sum, m) => sum + m.targetG, 0);
    const totalConsumedKcal = raw.reduce(
      (sum, m) => sum + m.consumedG * m.kcalFactor,
      0
    );
    const totalTargetKcal = raw.reduce(
      (sum, m) => sum + m.targetG * m.kcalFactor,
      0
    );

    const rows = raw.map((m) => {
      const consumedVal = unit === 'grams' ? m.consumedG : m.consumedG * m.kcalFactor;
      const targetVal = unit === 'grams' ? m.targetG : m.targetG * m.kcalFactor;
      const totalC = unit === 'grams' ? totalConsumedG : totalConsumedKcal;
      const totalT = unit === 'grams' ? totalTargetG : totalTargetKcal;

      const sharePct = totalC > 0 ? Math.round((consumedVal / totalC) * 100) : 0;
      const targetSharePct =
        totalT > 0 ? Math.round((targetVal / totalT) * 100) : 0;
      const attainmentPct =
        targetVal > 0 ? Math.round((consumedVal / targetVal) * 100) : 0;
      const deltaVal =
        unit === 'grams'
          ? m.deltaG
          : Math.round((m.consumedG - m.targetG) * m.kcalFactor);

      return {
        ...m,
        consumedVal,
        targetVal,
        sharePct,
        targetSharePct,
        attainmentPct,
        deltaVal,
      };
    });

    return {
      rows,
      totalConsumed: unit === 'grams' ? totalConsumedG : totalConsumedKcal,
      totalTarget: unit === 'grams' ? totalTargetG : totalTargetKcal,
      totalConsumedG,
      totalConsumedKcal,
      totalTargetKcal,
    };
  }, [consumed, targets, deltas, isTrainingDay, unit]);

  const hasConsumedData = macroRows.totalConsumed > 0;

  const consumedRingData: DonutSlice[] = useMemo(() => {
    if (!hasConsumedData) {
      return [
        {
          key: 'empty',
          name: 'Aucun apport enregistré',
          ring: 'Consommé',
          value: 1,
          targetValue: macroRows.totalTarget,
          consumedValue: 0,
          sharePct: 0,
          targetSharePct: 100,
          fill: 'rgba(148, 163, 184, 0.25)',
          isPlaceholder: true,
        },
      ];
    }
    return macroRows.rows.map((r) => ({
      key: r.key,
      name: r.name,
      ring: 'Consommé',
      value: Math.max(0.01, r.consumedVal),
      targetValue: r.targetVal,
      consumedValue: r.consumedVal,
      sharePct: r.sharePct,
      targetSharePct: r.targetSharePct,
      fill: r.color,
    }));
  }, [hasConsumedData, macroRows]);

  const targetRingData: DonutSlice[] = useMemo(() => {
    return macroRows.rows.map((r) => ({
      key: `${r.key}-target`,
      name: r.name,
      ring: 'Objectif',
      value: Math.max(0.01, r.targetVal),
      targetValue: r.targetVal,
      consumedValue: r.consumedVal,
      sharePct: r.sharePct,
      targetSharePct: r.targetSharePct,
      fill: r.color,
      fillOpacity: 0.35,
    }));
  }, [macroRows]);

  const globalPct =
    macroRows.totalTarget > 0
      ? Math.round((macroRows.totalConsumed / macroRows.totalTarget) * 100)
      : 0;
  const unitSuffix = unit === 'grams' ? 'g' : 'kcal';

  return (
    <section
      aria-labelledby="macro-donut-heading"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2
            id="macro-donut-heading"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Répartition des macronutriments vs objectifs
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Anneau extérieur : apports consommés · Anneau intérieur : répartition
            cible du jour
          </p>
        </div>

        <div
          role="group"
          aria-label="Unité d'affichage du graphique"
          className="inline-flex items-center gap-1 self-start rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/80 p-1"
        >
          <button
            type="button"
            onClick={() => setUnit('grams')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              unit === 'grams'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Grammes (g)
          </button>
          <button
            type="button"
            onClick={() => setUnit('kcal')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              unit === 'kcal'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Calories (kcal)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        {/* Concentric Donut Chart */}
        <div className="relative lg:col-span-5">
          <div className="relative h-[268px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={targetRingData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="43%"
                  outerRadius="57%"
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                  isAnimationActive={false}
                />
                <Pie
                  data={consumedRingData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="64%"
                  outerRadius="88%"
                  paddingAngle={hasConsumedData ? 2 : 0}
                  cornerRadius={hasConsumedData ? 4 : 0}
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                  isAnimationActive={false}
                />
                <Tooltip content={<MacroTooltip unit={unit} />} />
              </PieChart>
            </ResponsiveContainer>

            {/* Center Quantitative Readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {hasConsumedData ? 'Atteint' : 'Objectif'}
              </span>
              <span className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {hasConsumedData
                  ? `${Math.round(macroRows.totalConsumed)}`
                  : `${Math.round(macroRows.totalTarget)}`}
                <span className="ml-0.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                  {unitSuffix}
                </span>
              </span>
              <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                {hasConsumedData
                  ? `/ ${Math.round(macroRows.totalTarget)} ${unitSuffix} (${globalPct}%)`
                  : '0 % saisi'}
              </span>
            </div>
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-600" />
              <span>Anneau ext. : Consommé</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-600/35" />
              <span>Anneau int. : Objectif</span>
            </span>
          </div>
        </div>

        {/* Comparison Breakdown Table */}
        <div className="lg:col-span-7 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 font-medium">Macronutriment</th>
                  <th className="py-2.5 font-medium text-right">Consommé</th>
                  <th className="py-2.5 font-medium text-right">Objectif</th>
                  <th className="py-2.5 font-medium text-right">Part (réel / cible)</th>
                  <th className="py-2.5 font-medium text-right">Écart</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {macroRows.rows.map((r) => {
                  const deltaPositive = r.deltaVal >= 0;
                  return (
                    <tr key={r.key}>
                      <td className="py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`inline-block h-2.5 w-2.5 rounded-sm shrink-0 ${r.dotClass}`}
                          />
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {r.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {r.ratioHint}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                        {Math.round(r.consumedVal)} {unitSuffix}
                      </td>
                      <td className="py-3 text-right font-mono-tabular text-slate-600 dark:text-slate-400">
                        {Math.round(r.targetVal)} {unitSuffix}
                      </td>
                      <td className="py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                        {hasConsumedData ? `${r.sharePct}%` : '—'} /{' '}
                        {r.targetSharePct}%
                      </td>
                      <td
                        className={`py-3 text-right font-mono-tabular font-semibold ${
                          r.attainmentPct >= 85 && r.attainmentPct <= 115
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : r.attainmentPct < 85
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {deltaPositive
                          ? `+${Math.round(r.deltaVal * 10) / 10}`
                          : `${Math.round(r.deltaVal * 10) / 10}`}{' '}
                        {unitSuffix}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 dark:border-slate-800 text-xs">
                  <td className="pt-3 font-semibold text-slate-700 dark:text-slate-300">
                    Total énergétique estimé
                  </td>
                  <td className="pt-3 text-right font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
                    {Math.round(macroRows.totalConsumedKcal)} kcal
                  </td>
                  <td className="pt-3 text-right font-mono-tabular text-slate-600 dark:text-slate-400">
                    {Math.round(macroRows.totalTargetKcal)} kcal
                  </td>
                  <td className="pt-3 text-right font-mono-tabular text-slate-600 dark:text-slate-400">
                    100% / 100%
                  </td>
                  <td className="pt-3 text-right font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                    {macroRows.totalTargetKcal > 0
                      ? `${Math.round(
                          (macroRows.totalConsumedKcal /
                            macroRows.totalTargetKcal) *
                            100
                        )}%`
                      : '0%'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {!hasConsumedData && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 px-4 py-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Aucun repas enregistré aujourd&apos;hui. Enregistrez votre
                premier repas pour comparer votre répartition réelle à vos cibles.
              </p>
              <button
                type="button"
                onClick={onNavigateToMeals}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Utensils className="h-3.5 w-3.5" />
                <span>Enregistrer un repas</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
