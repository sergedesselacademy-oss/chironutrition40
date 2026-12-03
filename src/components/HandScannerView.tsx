import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Hand,
  History,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { apiFetch, compressImageToDataUrl } from '../lib/api';
import { HandHistoryView } from './HandHistoryView';
import type {
  HandAnalysisResult,
  HandCategory,
  HandMeasurement,
} from '../types';

const CATEGORY_META: Record<
  HandCategory,
  {
    label: string;
    shortTitle: string;
    instruction: string;
    referenceEquivalent: string;
    unitLabel: string;
    guideImage: string;
    defaultGrams: number;
  }
> = {
  protein: {
    label: 'Protéines',
    shortTitle: 'Main à plat, doigts serrés (vs steak)',
    instruction:
      'Placez votre main à plat, doigts bien serrés, en cadrant du pli du poignet jusqu’à la pointe des doigts.',
    referenceEquivalent:
      'Équivaut à un bon steak ou un gros blanc de poulet (environ 28 à 38 g de protéines nettes selon votre main).',
    unitLabel: 'g de protéines par portion',
    guideImage: '/src/assets/images/hand_protein_steak_compare_1795593053918.jpg',
    defaultGrams: 32,
  },
  carbs: {
    label: 'Glucides',
    shortTitle: 'Poing fermé en appui hypothénar (vs riz)',
    instruction:
      'Posez le poing fermé sur la table par l’éminence hypothénar (tranchant côté petit doigt), avec le pouce bien visible sur le dessus refermant la main.',
    referenceEquivalent:
      'Représente votre portion de référence de riz ou féculents (environ 35 à 50 g de glucides nets).',
    unitLabel: 'g de glucides par portion',
    guideImage: '/src/assets/images/hand_carbs_rice_compare_1795593054846.jpg',
    defaultGrams: 42,
  },
  veggies: {
    label: 'Légumes & crudités',
    shortTitle: 'Main ouverte en étoile (vs crudités)',
    instruction:
      'Posez la main ouverte à plat, les cinq doigts bien écartés en étoile.',
    referenceEquivalent:
      'Représente le volume minimal d’une portion de légumes et crudités (environ 180 à 240 g).',
    unitLabel: 'g de légumes par portion',
    guideImage: '/src/assets/images/hand_veggies_salad_compare_1795593055071.jpg',
    defaultGrams: 200,
  },
  fats: {
    label: 'Lipides',
    shortTitle: 'Première phalange du pouce (vs beurre / huile)',
    instruction:
      'Cadrez nettement l’extrémité de votre pouce (première phalange) à plat ou de profil.',
    referenceEquivalent:
      'Correspond à une portion de beurre de la taille d’une grosse noix ou à une demi-tasse à café transparente d’huile (10 à 15 g de lipides).',
    unitLabel: 'g de lipides par portion',
    guideImage: '/src/assets/images/hand_fats_butter_oil_compare_1795593056055.jpg',
    defaultGrams: 12,
  },
};

export const HandScannerView: React.FC = () => {
  const [subView, setSubView] = useState<'calibration' | 'history'>('calibration');
  const [category, setCategory] = useState<HandCategory>('protein');
  const [measurements, setMeasurements] = useState<HandMeasurement[]>([]);
  const [latestByCategory, setLatestByCategory] = useState<
    Record<string, HandMeasurement>
  >({});

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<HandAnalysisResult | null>(null);
  const [manualGrams, setManualGrams] = useState<string>('');
  const [manualSurface, setManualSurface] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadMeasurements = useCallback(async () => {
    try {
      const data = await apiFetch<{
        measurements: HandMeasurement[];
        latestByCategory: Record<string, HandMeasurement>;
      }>('/api/hand-measurements');
      setMeasurements(data.measurements);
      setLatestByCategory(data.latestByCategory);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    loadMeasurements();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [loadMeasurements]);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    setErrorMsg(null);
    setCapturedImage(null);
    setAnalysis(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setCameraError(
        'Accès caméra indisponible ou refusé. Utilisez le bouton d’importation photo ci-dessous.'
      );
    }
  };

  const runAnalysis = async (dataUrl: string, targetCat: HandCategory) => {
    setAnalyzing(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ analysis: HandAnalysisResult }>(
        '/api/hand-measurements/analyze',
        {
          method: 'POST',
          body: JSON.stringify({
            imageBase64: dataUrl,
            mimeType: 'image/jpeg',
            category: targetCat,
          }),
        }
      );
      setAnalysis(res.analysis);
      setManualGrams(String(Math.round(res.analysis.estimatedGramsRef)));
      setManualSurface(String(Math.round(res.analysis.estimatedSurfaceCm2)));
    } catch (err: any) {
      setErrorMsg(
        err.message ||
          'Analyse photographique indisponible. Vous pouvez saisir et valider votre mesure manuellement.'
      );
      const fallback = CATEGORY_META[targetCat].defaultGrams;
      setManualGrams(String(fallback));
      setManualSurface('120');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCaptureFrame = async () => {
    if (!videoRef.current) return;
    const dataUrl = await compressImageToDataUrl(videoRef.current, 900, 0.78);
    stopCamera();
    setCapturedImage(dataUrl);
    await runAnalysis(dataUrl, category);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const dataUrl = await compressImageToDataUrl(file, 900, 0.78);
    setCapturedImage(dataUrl);
    await runAnalysis(dataUrl, category);
    e.target.value = '';
  };

  const handleSaveMeasurement = async () => {
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const gramsValue =
        Number(manualGrams) || CATEGORY_META[category].defaultGrams;
      const surfaceValue = Number(manualSurface) || 100;
      await apiFetch('/api/hand-measurements', {
        method: 'POST',
        body: JSON.stringify({
          category,
          estimatedSurfaceCm2: surfaceValue,
          estimatedGramsRef: analysis?.estimatedGramsRef ?? gramsValue,
          manualOverrideGrams: gramsValue,
          aiNotes: analysis?.postureFeedback ?? 'Validation manuelle utilisateur',
          photoDataUrl: capturedImage,
        }),
      });
      setStatusMsg(
        `Repère « ${CATEGORY_META[category].label} » validé et enregistré (${gramsValue} g).`
      );
      await loadMeasurements();
    } catch (err: any) {
      setErrorMsg(err.message || 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const meta = CATEGORY_META[category];

  const switchSubView = (next: 'calibration' | 'history') => {
    if (next === 'history') {
      stopCamera();
    }
    setSubView(next);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Calibrage des portions par scan de la main
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Photographiez votre main selon la consigne visuelle de chaque famille
            alimentaire, puis consultez l’historique de vos mesures.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1"
          role="tablist"
          aria-label="Sous-vues Scan Main"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'calibration'}
            onClick={() => switchSubView('calibration')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'calibration'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Camera className="h-4 w-4" />
            <span>Calibration</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'history'}
            onClick={() => switchSubView('history')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'history'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <History className="h-4 w-4" />
            <span>
              Historique
              {measurements.length > 0 ? ` (${measurements.length})` : ''}
            </span>
          </button>
        </div>
      </div>

      {subView === 'history' ? (
        <HandHistoryView
          measurements={measurements}
          categoryMeta={CATEGORY_META}
          initialCategory={category}
          onGoToCalibration={(targetCat) => {
            if (targetCat) setCategory(targetCat);
            setAnalysis(null);
            setCapturedImage(null);
            setStatusMsg(null);
            setErrorMsg(null);
            switchSubView('calibration');
          }}
          onMeasurementDeleted={loadMeasurements}
        />
      ) : (
        <>
      {/* Category Tabs */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 sm:grid-cols-4">
        {(Object.keys(CATEGORY_META) as HandCategory[]).map((cat) => {
          const item = CATEGORY_META[cat];
          const calibrated = latestByCategory[cat];
          const isActive = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setAnalysis(null);
                setCapturedImage(null);
                setStatusMsg(null);
                setErrorMsg(null);
              }}
              className={`min-h-[48px] rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="block text-sm font-semibold whitespace-nowrap truncate">
                {item.label}
              </span>
              <span
                className={`mt-0.5 block font-mono-tabular text-xs ${
                  isActive
                    ? 'text-emerald-300 dark:text-emerald-700'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {calibrated
                  ? `${Math.round(
                      calibrated.manualOverrideGrams ?? calibrated.estimatedGramsRef
                    )} g validés`
                  : 'À calibrer'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Visual Instructions & Guide Photo */}
        <section className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-5">
          <div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Consigne visuelle · {meta.label}
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              {meta.shortTitle}
            </h2>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 aspect-[4/3]">
            <img
              src={meta.guideImage}
              alt={meta.shortTitle}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
            <p className="font-medium text-slate-900 dark:text-slate-100">{meta.instruction}</p>
            <p className="text-slate-600 dark:text-slate-400">{meta.referenceEquivalent}</p>
          </div>

          <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              La reconnaissance photographique reste une estimation visuelle
              indicative et ne constitue jamais une mesure nutritionnelle exacte.
              Vous gardez la main pour corriger la valeur.
            </span>
          </div>
        </section>

        {/* Right: Camera / Photo Capture & Manual Validation */}
        <section className="space-y-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Capture et estimation
            </h2>
            <div className="flex flex-wrap gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>Ouvrir la caméra</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Fermer caméra
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>Importer une photo</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          </div>

          {cameraError && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
              {cameraError}
            </div>
          )}

          {/* Camera Viewport / Preview */}
          <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 aspect-[4/3] flex items-center justify-center">
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                {/* Anatomical Alignment Frame Overlay */}
                <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-dashed border-emerald-400/80 flex flex-col items-center justify-end pb-3">
                  <span className="rounded-md bg-slate-950/75 px-3 py-1 text-xs font-medium text-white">
                    {meta.shortTitle}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-white px-6 py-2.5 text-sm font-semibold text-slate-900 shadow-lg hover:bg-slate-100 cursor-pointer"
                >
                  <Camera className="h-4 w-4 text-emerald-700" />
                  <span>Capturer la main</span>
                </button>
              </>
            ) : capturedImage ? (
              <img
                src={capturedImage}
                alt="Capture de la main"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="px-6 text-center text-slate-300">
                <Hand className="mx-auto h-10 w-10 text-slate-400" />
                <p className="mt-3 text-sm font-medium text-white">
                  Prêt pour la capture « {meta.label} »
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Activez votre caméra ou importez une photo pour estimer la
                  surface de votre main.
                </p>
              </div>
            )}
          </div>

          {analyzing && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 text-sm text-slate-700 dark:text-slate-300">
              <RefreshCw className="h-4 w-4 animate-spin text-emerald-700 dark:text-emerald-400" />
              <span>Analyse visuelle de la posture et de la surface en cours…</span>
            </div>
          )}

          {analysis && (
            <div
              className={`rounded-xl border p-4 text-sm ${
                analysis.postureValid
                  ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200'
                  : 'border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200'
              }`}
            >
              <p className="font-semibold">
                {analysis.postureValid
                  ? 'Posture reconnue conforme à la consigne'
                  : 'Posture à ajuster'}
              </p>
              <p className="mt-1 text-xs leading-relaxed">
                {analysis.postureFeedback}
              </p>
              <p className="mt-2 text-xs opacity-80">
                {analysis.confidenceDisclaimer}
              </p>
            </div>
          )}

          {/* Validation / Manual Correction Form */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Validation ou correction manuelle
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Portion de référence ({meta.unitLabel})
                </span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={manualGrams}
                  onChange={(e) => setManualGrams(e.target.value)}
                  placeholder={String(meta.defaultGrams)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Surface estimée (cm²)
                </span>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={manualSurface}
                  onChange={(e) => setManualSurface(e.target.value)}
                  placeholder="120"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                />
              </label>
            </div>

            {statusMsg && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveMeasurement}
              disabled={saving || !manualGrams}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              <span>
                {saving
                  ? 'Enregistrement…'
                  : 'Valider et enregistrer ma mesure'}
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Compact preview footer linking to the dedicated Historique view */}
      {measurements.length > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {measurements.length}{' '}
              {measurements.length > 1
                ? 'mesures enregistrées dans votre historique'
                : 'mesure enregistrée dans votre historique'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Visualisez l’évolution de vos portions (g et cm²) et comparez vos
              calibrages passés.
            </p>
          </div>
          <button
            type="button"
            onClick={() => switchSubView('history')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <History className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <span>Voir l’historique et l’évolution</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      )}
      {/* Reference Hand Gestures Gallery (Code-Access Only) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="max-w-2xl">
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-xl">
            Les quatre gestes de référence par mesure de la main
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Cliquez sur une carte pour calibrer le repère correspondant avec votre
            caméra ou une photo.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(Object.keys(CATEGORY_META) as HandCategory[]).map((catKey, idx) => {
            const item = CATEGORY_META[catKey];
            const isSelected = category === catKey;
            return (
              <button
                key={catKey}
                type="button"
                onClick={() => {
                  setCategory(catKey);
                  setAnalysis(null);
                  setCapturedImage(null);
                  setStatusMsg(null);
                  setErrorMsg(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`overflow-hidden rounded-2xl border text-left transition-colors cursor-pointer flex flex-col ${
                  isSelected
                    ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={item.guideImage}
                    alt={item.shortTitle}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      0{idx + 1} · {item.label}
                    </span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      ~{item.defaultGrams} g / portion
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {item.shortTitle}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.instruction} {item.referenceEquivalent}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
        </>
      )}
    </div>
  );
};
