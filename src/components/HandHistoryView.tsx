import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Calendar, Hand, Plus, Trash2, TrendingUp } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { HandCategory, HandMeasurement } from '../types';

export interface CategoryHistoryMeta {
  label: string;
  shortTitle: string;
  unitLabel: string;
  defaultGrams: number;
}

interface HandHistoryViewProps {
  measurements: HandMeasurement[];
  categoryMeta: Record<HandCategory, CategoryHistoryMeta>;
  initialCategory?: HandCategory;
  onGoToCalibration: (cat?: HandCategory) => void;
  onMeasurementDeleted: () => Promise<void> | void;
}

const CATEGORIES: HandCategory[] = ['protein', 'carbs', 'veggies', 'fats'];

function getValidatedGrams(m: HandMeasurement): number {
  return Math.round(m.manualOverrideGrams ?? m.estimatedGramsRef);
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

function formatFullDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })} · ${d.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export const HandHistoryView: React.FC<HandHistoryViewProps> = ({
  measurements,
  categoryMeta,
  initialCategory,
  onGoToCalibration,
  onMeasurementDeleted,
}) => {
  const [filterCategory, setFilterCategory] = useState<'all' | HandCategory>('all');

  const firstPopulatedCategory = useMemo<HandCategory>(() => {
    if (initialCategory && measurements.some((m) => m.category === initialCategory)) {
      return initialCategory;
    }
    const found = CATEGORIES.find((c) => measurements.some((m) => m.category === c));
    return found ?? initialCategory ?? 'protein';
  }, [initialCategory, measurements]);

  const [chartCategory, setChartCategory] = useState<HandCategory>(firstPopulatedCategory);
  const [selectedPointId, setSelectedPointId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (filterCategory !== 'all') {
      setChartCategory(filterCategory);
    } else if (!measurements.some((m) => m.category === chartCategory)) {
      setChartCategory(firstPopulatedCategory);
    }
  }, [filterCategory, measurements, chartCategory, firstPopulatedCategory]);

  // Measurements for the selected chart category sorted chronologically (oldest -> newest)
  const chartSeries = useMemo(() => {
    return measurements
      .filter((m) => m.category === chartCategory)
      .slice()
      .sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
  }, [measurements, chartCategory]);

  // Filtered list for the log (newest -> oldest)
  const filteredMeasurements = useMemo(() => {
    const list =
      filterCategory === 'all'
        ? measurements
        : measurements.filter((m) => m.category === filterCategory);
    return list
      .slice()
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [measurements, filterCategory]);

  useEffect(() => {
    if (chartSeries.length > 0) {
      setSelectedPointId(chartSeries[chartSeries.length - 1].id);
    } else {
      setSelectedPointId(null);
    }
  }, [chartSeries]);

  const selectedPoint = useMemo(() => {
    if (chartSeries.length === 0) return null;
    return (
      chartSeries.find((m) => m.id === selectedPointId) ??
      chartSeries[chartSeries.length - 1]
    );
  }, [chartSeries, selectedPointId]);

  // Summary metrics for chartCategory
  const evolutionStats = useMemo(() => {
    if (chartSeries.length === 0) return null;
    const first = chartSeries[0];
    const latest = chartSeries[chartSeries.length - 1];
    const firstG = getValidatedGrams(first);
    const latestG = getValidatedGrams(latest);
    const deltaG = latestG - firstG;
    const deltaPct = firstG > 0 ? Math.round((deltaG / firstG) * 100) : 0;

    const firstSurface = Math.round(first.estimatedSurfaceCm2);
    const latestSurface = Math.round(latest.estimatedSurfaceCm2);
    const deltaSurface = latestSurface - firstSurface;

    const avgAdjustment =
      chartSeries.reduce((acc, m) => {
        const val = getValidatedGrams(m);
        const ai = Math.round(m.estimatedGramsRef);
        return acc + (val - ai);
      }, 0) / chartSeries.length;

    const hasAiDiff = chartSeries.some(
      (m) =>
        m.manualOverrideGrams !== null &&
        Math.round(m.manualOverrideGrams) !== Math.round(m.estimatedGramsRef)
    );

    return {
      count: chartSeries.length,
      latestG,
      latestSurface,
      deltaG,
      deltaPct,
      deltaSurface,
      avgAdjustment: Math.round(avgAdjustment),
      hasAiDiff,
    };
  }, [chartSeries]);

  // SVG chart geometry
  const chartGeometry = useMemo(() => {
    const width = 680;
    const height = 230;
    const padLeft = 48;
    const padRight = 24;
    const padTop = 22;
    const padBottom = 38;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    if (chartSeries.length === 0) {
      return null;
    }

    const allValues: number[] = [];
    for (const m of chartSeries) {
      allValues.push(getValidatedGrams(m));
      allValues.push(Math.round(m.estimatedGramsRef));
    }

    const rawMin = Math.min(...allValues);
    const rawMax = Math.max(...allValues);
    const span = Math.max(rawMax - rawMin, 6);
    const yMin = Math.max(0, Math.floor(rawMin - span * 0.2));
    const yMax = Math.ceil(rawMax + span * 0.2);
    const yRange = Math.max(yMax - yMin, 1);

    const points = chartSeries.map((m, idx) => {
      const x =
        chartSeries.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (chartSeries.length - 1)) * plotW;
      const valG = getValidatedGrams(m);
      const aiG = Math.round(m.estimatedGramsRef);
      const yVal = padTop + plotH - ((valG - yMin) / yRange) * plotH;
      const yAi = padTop + plotH - ((aiG - yMin) / yRange) * plotH;
      return {
        measurement: m,
        x,
        yVal,
        yAi,
        valG,
        aiG,
      };
    });

    const yTicks = [0, 0.33, 0.66, 1].map((ratio) => {
      const value = Math.round(yMin + ratio * yRange);
      const y = padTop + plotH - ratio * plotH;
      return { value, y };
    });

    const valPolyline = points.map((p) => `${p.x.toFixed(1)},${p.yVal.toFixed(1)}`).join(' ');
    const aiPolyline = points.map((p) => `${p.x.toFixed(1)},${p.yAi.toFixed(1)}`).join(' ');
    const areaPath =
      points.length > 1
        ? `M ${points[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)} ` +
          points.map((p) => `L ${p.x.toFixed(1)},${p.yVal.toFixed(1)}`).join(' ') +
          ` L ${points[points.length - 1].x.toFixed(1)},${(padTop + plotH).toFixed(1)} Z`
        : '';

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotH,
      points,
      yTicks,
      valPolyline,
      aiPolyline,
      areaPath,
    };
  }, [chartSeries]);

  const handleConfirmDelete = async (id: number) => {
    setDeletingId(id);
    setDeleteError(null);
    try {
      await apiFetch(`/api/hand-measurements/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      await onMeasurementDeleted();
    } catch (err: any) {
      setDeleteError(err.message || 'Impossible de supprimer cette mesure.');
    } finally {
      setDeletingId(null);
    }
  };

  if (measurements.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
          <Calendar className="h-6 w-6" />
        </div>
        <h2 className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
          Aucune mesure enregistrée pour le moment
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Effectuez votre premier scan de main pour calibrer vos repères visuels et
          suivre l’évolution de vos estimations de portions au fil du temps.
        </p>
        <button
          type="button"
          onClick={() => onGoToCalibration('protein')}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Faire ma première mesure</span>
        </button>
      </section>
    );
  }

  const activeMeta = categoryMeta[chartCategory];

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filtrer par catégorie">
          <button
            type="button"
            role="tab"
            aria-selected={filterCategory === 'all'}
            onClick={() => setFilterCategory('all')}
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              filterCategory === 'all'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Toutes ({measurements.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = measurements.filter((m) => m.category === cat).length;
            const active = filterCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterCategory(cat)}
                className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {categoryMeta[cat].label} ({count})
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onGoToCalibration(chartCategory)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
          <span>Nouvelle mesure</span>
        </button>
      </div>

      {/* Evolution Chart Section */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Évolution des estimations · {activeMeta.label}</span>
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              Courbe de calibration ({activeMeta.unitLabel})
            </h2>
          </div>

          {filterCategory === 'all' && (
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setChartCategory(cat)}
                  className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    chartCategory === cat
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {categoryMeta[cat].label}
                </button>
              ))}
            </div>
          )}
        </div>

        {chartSeries.length === 0 || !chartGeometry || !evolutionStats ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Aucune mesure « {activeMeta.label} » enregistrée
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Lancez un scan de cette posture pour initialiser la courbe de suivi.
            </p>
            <button
              type="button"
              onClick={() => onGoToCalibration(chartCategory)}
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500 cursor-pointer"
            >
              <span>Calibrer « {activeMeta.label} »</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <>
            {/* 3-Metric Summary Grid */}
            <div className="grid grid-cols-1 divide-y divide-slate-200 dark:divide-slate-700 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Dernière portion validée</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {evolutionStats.latestG} g
                </p>
                <p className="mt-0.5 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                  Surface estimée : {evolutionStats.latestSurface} cm²
                </p>
              </div>

              <div className="p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Évolution depuis le 1er scan</p>
                <p
                  className={`mt-1 font-mono-tabular text-2xl font-bold ${
                    evolutionStats.deltaG === 0
                      ? 'text-slate-900 dark:text-slate-100'
                      : evolutionStats.deltaG > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {evolutionStats.count < 2
                    ? 'Point initial'
                    : `${evolutionStats.deltaG > 0 ? '+' : ''}${evolutionStats.deltaG} g`}
                </p>
                <p className="mt-0.5 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                  {evolutionStats.count < 2
                    ? '1 mesure disponible'
                    : `${evolutionStats.deltaPct > 0 ? '+' : ''}${evolutionStats.deltaPct} % · ${
                        evolutionStats.deltaSurface > 0 ? '+' : ''
                      }${evolutionStats.deltaSurface} cm²`}
                </p>
              </div>

              <div className="p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Calibrages & écart IA</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {evolutionStats.count} {evolutionStats.count > 1 ? 'mesures' : 'mesure'}
                </p>
                <p className="mt-0.5 font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                  {evolutionStats.avgAdjustment === 0
                    ? 'Conforme à l’estimation IA'
                    : `Ajustement moyen : ${evolutionStats.avgAdjustment > 0 ? '+' : ''}${evolutionStats.avgAdjustment} g`}
                </p>
              </div>
            </div>

            {/* Responsive SVG Line Chart */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-block h-0.5 w-5 bg-emerald-700 dark:bg-emerald-400" />
                    <span>Portion validée (g)</span>
                  </span>
                  {evolutionStats.hasAiDiff && (
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-slate-500 dark:border-slate-400" />
                      <span>Estimation IA brute (g)</span>
                    </span>
                  )}
                </div>
                {chartSeries.length === 1 && (
                  <span className="text-slate-500 dark:text-slate-400">
                    Enregistrez une 2e mesure pour tracer la progression dans le temps.
                  </span>
                )}
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                  className="w-full min-w-[460px] h-auto select-none"
                  role="img"
                  aria-label={`Évolution des portions ${activeMeta.label}`}
                >
                  <defs>
                    <linearGradient id="handHistoryArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.2" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Gridlines & Y Ticks */}
                  {chartGeometry.yTicks.map((tick, idx) => (
                    <g key={idx}>
                      <line
                        x1={chartGeometry.padLeft}
                        y1={tick.y}
                        x2={chartGeometry.width - chartGeometry.padRight}
                        y2={tick.y}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeWidth="1"
                      />
                      <text
                        x={chartGeometry.padLeft - 8}
                        y={tick.y + 4}
                        textAnchor="end"
                        className="fill-slate-500 dark:fill-slate-400 font-mono text-[11px]"
                      >
                        {tick.value}g
                      </text>
                    </g>
                  ))}

                  {/* Area under validated curve */}
                  {chartGeometry.areaPath && (
                    <path d={chartGeometry.areaPath} fill="url(#handHistoryArea)" />
                  )}

                  {/* Dashed AI baseline curve if user adjusted values */}
                  {evolutionStats.hasAiDiff && chartGeometry.points.length > 1 && (
                    <polyline
                      fill="none"
                      className="stroke-slate-500 dark:stroke-slate-400"
                      strokeWidth="1.75"
                      strokeDasharray="5 4"
                      points={chartGeometry.aiPolyline}
                    />
                  )}

                  {/* Validated portion curve */}
                  {chartGeometry.points.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={chartGeometry.valPolyline}
                    />
                  )}

                  {/* Interactive Data Nodes + X-Axis Labels */}
                  {chartGeometry.points.map((pt, idx) => {
                    const isSelected = selectedPoint?.id === pt.measurement.id;
                    const showXLabel =
                      chartGeometry.points.length <= 7 ||
                      idx === 0 ||
                      idx === chartGeometry.points.length - 1 ||
                      idx % Math.ceil(chartGeometry.points.length / 6) === 0;
                    const baselineY = chartGeometry.padTop + chartGeometry.plotH;

                    return (
                      <g
                        key={pt.measurement.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedPointId(pt.measurement.id)}
                        onMouseEnter={() => setSelectedPointId(pt.measurement.id)}
                      >
                        {isSelected && (
                          <line
                            x1={pt.x}
                            y1={chartGeometry.padTop}
                            x2={pt.x}
                            y2={baselineY}
                            stroke="#10b981"
                            strokeOpacity="0.3"
                            strokeWidth="1.5"
                            strokeDasharray="3 3"
                          />
                        )}

                        {evolutionStats.hasAiDiff && pt.aiG !== pt.valG && (
                          <circle
                            cx={pt.x}
                            cy={pt.yAi}
                            r={3.5}
                            className="fill-white dark:fill-slate-900 stroke-slate-500 dark:stroke-slate-400"
                            strokeWidth="1.75"
                          />
                        )}

                        <circle
                          cx={pt.x}
                          cy={pt.yVal}
                          r={isSelected ? 6.5 : 4.5}
                          className={
                            isSelected
                              ? 'fill-emerald-700 dark:fill-emerald-400'
                              : 'fill-white dark:fill-slate-900'
                          }
                          stroke="#10b981"
                          strokeWidth="2.5"
                        />

                        {/* Value callout above selected point */}
                        {isSelected && (
                          <text
                            x={pt.x}
                            y={Math.max(13, pt.yVal - 11)}
                            textAnchor="middle"
                            className="fill-slate-900 dark:fill-slate-100 font-mono text-[11px] font-semibold"
                          >
                            {pt.valG} g
                          </text>
                        )}

                        {/* Invisible wider hit area for touch/mouse */}
                        <circle cx={pt.x} cy={pt.yVal} r={18} fill="transparent" />

                        {showXLabel && (
                          <text
                            x={pt.x}
                            y={baselineY + 20}
                            textAnchor="middle"
                            className="fill-slate-500 dark:fill-slate-400 text-[11px]"
                          >
                            {formatShortDate(pt.measurement.createdAt)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Selected Measurement Inspector */}
              {selectedPoint && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      Mesure sélectionnée · {formatFullDateTime(selectedPoint.createdAt)}
                    </p>
                    {selectedPoint.aiNotes && (
                      <p className="text-slate-600 dark:text-slate-400">{selectedPoint.aiNotes}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
                    <span className="text-slate-700 dark:text-slate-300">
                      Surface :{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {Math.round(selectedPoint.estimatedSurfaceCm2)} cm²
                      </strong>
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      IA :{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {Math.round(selectedPoint.estimatedGramsRef)} g
                      </strong>
                    </span>
                    <span className="text-emerald-800 dark:text-emerald-400 font-semibold">
                      Validé : {getValidatedGrams(selectedPoint)} g
                    </span>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* Chronological Measurement Log */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Journal complet des mesures ({filteredMeasurements.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Comparatif entre l’estimation visuelle initiale et votre valeur validée.
            </p>
          </div>
        </div>

        {deleteError && (
          <div className="mt-4 rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200">
            {deleteError}
          </div>
        )}

        {filteredMeasurements.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Aucune mesure enregistrée dans cette catégorie.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredMeasurements.map((m) => {
              const catInfo = categoryMeta[m.category];
              const validatedG = getValidatedGrams(m);
              const aiG = Math.round(m.estimatedGramsRef);
              const wasAdjusted =
                m.manualOverrideGrams !== null && validatedG !== aiG;
              const isConfirming = confirmDeleteId === m.id;
              const isDeleting = deletingId === m.id;

              return (
                <div
                  key={m.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {m.photoDataUrl && !brokenImages[m.id] ? (
                      <img
                        src={m.photoDataUrl}
                        alt={catInfo?.label || m.category}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [m.id]: true }))
                        }
                        className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 object-cover bg-slate-100 dark:bg-slate-800"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        <Hand className="h-5 w-5" />
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {catInfo?.label || m.category}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                          {formatFullDateTime(m.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                        Surface {Math.round(m.estimatedSurfaceCm2)} cm²
                        <span className="mx-1.5 text-slate-300 dark:text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        IA {aiG} g
                        {wasAdjusted && (
                          <>
                            <span className="mx-1.5 text-slate-300 dark:text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-sans font-medium text-amber-800 dark:text-amber-300">
                              Ajustement manuel ({validatedG - aiG > 0 ? '+' : ''}
                              {validatedG - aiG} g)
                            </span>
                          </>
                        )}
                      </p>

                      {m.aiNotes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {m.aiNotes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                    <span className="font-mono-tabular text-base font-bold text-emerald-700 dark:text-emerald-400">
                      {validatedG} g / portion
                    </span>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(m.id)}
                          disabled={isDeleting}
                          className="min-h-[36px] rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
                        >
                          {isDeleting ? 'Suppression…' : 'Confirmer'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                          className="min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setConfirmDeleteId(m.id);
                        }}
                        aria-label={`Supprimer la mesure du ${formatFullDateTime(m.createdAt)}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:border-red-200 dark:hover:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
