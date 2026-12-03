import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Info,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch, compressImageToDataUrl } from '../lib/api';
import type {
  DailyTargets,
  MealAnalysisResult,
  MealFoodItem,
  SuggestionItem,
} from '../types';

interface MealLoggerViewProps {
  date: string;
  targets: DailyTargets;
  proteinSnacks: SuggestionItem[];
  onMealSaved: () => void;
}

const MEAL_TYPE_LABELS: Record<
  'breakfast' | 'lunch' | 'dinner' | 'snack',
  string
> = {
  breakfast: 'Petit-déjeuner (min. 30 g protéines)',
  lunch: 'Déjeuner',
  dinner: 'Dîner (portion glucidique principale)',
  snack: 'Collation / Complément',
};

export const MealLoggerView: React.FC<MealLoggerViewProps> = ({
  date,
  targets,
  proteinSnacks,
  onMealSaved,
}) => {
  const [mealType, setMealType] = useState<
    'breakfast' | 'lunch' | 'dinner' | 'snack'
  >('lunch');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [title, setTitle] = useState('');
  const [items, setItems] = useState<MealFoodItem[]>([]);
  const [proteinG, setProteinG] = useState<string>('0');
  const [carbsG, setCarbsG] = useState<string>('0');
  const [fatsG, setFatsG] = useState<string>('0');
  const [veggiesPortions, setVeggiesPortions] = useState<string>('1');
  const [dietaryAlert, setDietaryAlert] = useState<string>('');
  const [aiConfidenceNote, setAiConfidenceNote] = useState<string>('');
  const [confirmedAccurate, setConfirmedAccurate] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [initialEstimate, setInitialEstimate] = useState<{
    proteinG: number;
    carbsG: number;
    fatsG: number;
  } | null>(null);

  const [showProteinDeficitAlert, setShowProteinDeficitAlert] = useState(false);
  const [showComplementPicker, setShowComplementPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    setErrorMsg(null);
    setSuccessMsg(null);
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
        'Caméra inaccessible. Importez une photo depuis votre appareil ou saisissez les aliments manuellement.'
      );
    }
  };

  const runPhotoAnalysis = async (dataUrl: string) => {
    setAnalyzing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setConfirmedAccurate(false);
    try {
      const res = await apiFetch<{ analysis: MealAnalysisResult }>(
        '/api/meals/analyze-photo',
        {
          method: 'POST',
          body: JSON.stringify({
            imageBase64: dataUrl,
            mimeType: 'image/jpeg',
            mealType,
          }),
        }
      );
      const a = res.analysis;
      const estP = Math.round((a.proteinG || 0) * 10) / 10;
      const estC = Math.round((a.carbsG || 0) * 10) / 10;
      const estF = Math.round((a.fatsG || 0) * 10) / 10;
      setTitle(a.title || 'Repas photographié');
      setItems(a.items || []);
      setProteinG(String(estP));
      setCarbsG(String(estC));
      setFatsG(String(estF));
      setVeggiesPortions(String(a.veggiesPortions ?? 1));
      setDietaryAlert(a.dietaryAlert || '');
      setAiConfidenceNote(
        a.aiConfidenceNote ||
          'Estimation visuelle indicative : vérifiez et ajustez manuellement les aliments et quantités avant d’enregistrer.'
      );
      setInitialEstimate({ proteinG: estP, carbsG: estC, fatsG: estF });
    } catch (err: any) {
      setErrorMsg(
        err.message ||
          'Analyse photo impossible pour le moment. Saisissez les quantités manuellement.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const processSelectedFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Format non supporté : veuillez importer une image (JPEG, PNG, WebP).');
      return;
    }
    stopCamera();
    setErrorMsg(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.78);
      setPhotoDataUrl(dataUrl);
      await runPhotoAnalysis(dataUrl);
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Impossible de lire cette image. Essayez un autre fichier.'
      );
    }
  };

  const clearPhoto = () => {
    setPhotoDataUrl(null);
    setDietaryAlert('');
    setAiConfidenceNote('');
    setConfirmedAccurate(false);
    setInitialEstimate(null);
  };

  const handleCapture = async () => {
    if (!videoRef.current) return;
    const dataUrl = await compressImageToDataUrl(videoRef.current, 960, 0.78);
    stopCamera();
    setPhotoDataUrl(dataUrl);
    await runPhotoAnalysis(dataUrl);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processSelectedFile(file);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processSelectedFile(file);
    }
  };

  const recomputeTotalsFromItems = (nextItems: MealFoodItem[]) => {
    const p = nextItems.reduce((s, it) => s + (Number(it.proteinG) || 0), 0);
    const c = nextItems.reduce((s, it) => s + (Number(it.carbsG) || 0), 0);
    const f = nextItems.reduce((s, it) => s + (Number(it.fatsG) || 0), 0);
    setProteinG(String(Math.round(p * 10) / 10));
    setCarbsG(String(Math.round(c * 10) / 10));
    setFatsG(String(Math.round(f * 10) / 10));
  };

  const handleItemChange = (
    idx: number,
    field: keyof MealFoodItem,
    value: string
  ) => {
    const updated = items.map((item, i) => {
      if (i !== idx) return item;
      if (field === 'name' || field === 'handEquivalent') {
        return { ...item, [field]: value };
      }
      return { ...item, [field]: Number(value) || 0 };
    });
    setItems(updated);
    if (field === 'proteinG' || field === 'carbsG' || field === 'fatsG') {
      recomputeTotalsFromItems(updated);
    }
  };

  const addEmptyItem = () => {
    setItems((prev) => [
      ...prev,
      {
        name: 'Nouvel aliment',
        estimatedGrams: 100,
        handEquivalent: '1 portion',
        proteinG: 0,
        carbsG: 0,
        fatsG: 0,
      },
    ]);
  };

  const removeItem = (idx: number) => {
    const next = items.filter((_, i) => i !== idx);
    setItems(next);
    recomputeTotalsFromItems(next);
  };

  const getMealProteinTarget = () => {
    if (mealType === 'breakfast') return targets.mealDistribution.breakfast.minProteinG;
    if (mealType === 'lunch') return targets.mealDistribution.lunch.proteinG;
    if (mealType === 'dinner') return targets.mealDistribution.dinner.proteinG;
    return 15;
  };

  const getMealCarbsTarget = () => {
    if (mealType === 'breakfast') return targets.mealDistribution.breakfast.carbsG;
    if (mealType === 'lunch') return targets.mealDistribution.lunch.carbsG;
    if (mealType === 'dinner') return targets.mealDistribution.dinner.carbsG;
    return 25;
  };

  const currentP = Number(proteinG) || 0;
  const currentC = Number(carbsG) || 0;
  const currentF = Number(fatsG) || 0;
  const targetP = getMealProteinTarget();
  const targetC = getMealCarbsTarget();
  const isProteinInsufficient =
    mealType !== 'snack' && currentP < targetP * 0.85;
  const mealStatusLabel = isProteinInsufficient
    ? 'Insuffisant en protéines'
    : currentP > targetP * 1.45
    ? 'Excédentaire'
    : 'Conforme';

  const commitMeal = async (
    deficitAction: string | null = null,
    overrideTitle?: string,
    overrideP?: number,
    overrideC?: number,
    overrideF?: number
  ) => {
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const finalP = overrideP ?? currentP;
      const finalC = overrideC ?? currentC;
      const finalF = overrideF ?? currentF;
      const deficitGrams = Math.max(0, Math.round(targetP - finalP));

      const finalTitle = overrideTitle || title || MEAL_TYPE_LABELS[mealType];
      const finalCalories = Math.round(finalP * 4 + finalC * 4 + finalF * 9);

      await apiFetch('/api/meals', {
        method: 'POST',
        body: JSON.stringify({
          date,
          mealType,
          title: finalTitle,
          items,
          proteinG: finalP,
          carbsG: finalC,
          fatsG: finalF,
          veggiesPortions: Number(veggiesPortions) || 0,
          calories: finalCalories,
          proteinDeficitAction: deficitAction,
          deficitGrams,
          photoDataUrl,
          aiConfidenceNote,
        }),
      });

      setSuccessMsg('Repas confirmé et enregistré dans votre journal.');
      setShowProteinDeficitAlert(false);
      setShowComplementPicker(false);
      setPhotoDataUrl(null);
      setTitle('');
      setItems([]);
      setProteinG('0');
      setCarbsG('0');
      setFatsG('0');
      setVeggiesPortions('1');
      setDietaryAlert('');
      setAiConfidenceNote('');
      setInitialEstimate(null);
      setConfirmedAccurate(false);
      onMealSaved();
    } catch (err: any) {
      const msg = String(err.message || '');
      setErrorMsg(msg || 'Erreur lors de l’enregistrement.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (photoDataUrl && !confirmedAccurate) {
      setErrorMsg(
        'Veuillez cocher la case de confirmation après avoir vérifié les aliments et quantités estimés par la photo.'
      );
      return;
    }

    if (isProteinInsufficient) {
      setShowProteinDeficitAlert(true);
      return;
    }

    await commitMeal(null);
  };

  const handleImmediateProteinBoost = async () => {
    const addedItem: MealFoodItem = {
      name: 'Complément immédiat (+150 g filet de poulet ou équivalent)',
      estimatedGrams: 150,
      handEquivalent: '1 paume',
      proteinG: Math.max(20, Math.round(targetP - currentP)),
      carbsG: 0,
      fatsG: 2,
    };
    const nextItems = [...items, addedItem];
    setItems(nextItems);
    const nextP = currentP + addedItem.proteinG;
    const nextF = currentF + addedItem.fatsG;
    setProteinG(String(nextP));
    setFatsG(String(nextF));
    await commitMeal(
      'completed_now',
      title ? `${title} + complément` : 'Repas complété en protéines',
      nextP,
      currentC,
      nextF
    );
  };

  const handleSelectProteinComplement = async (snack: SuggestionItem) => {
    const addedItem: MealFoodItem = {
      name: snack.title,
      estimatedGrams: 100,
      handEquivalent: 'Complément sélectionné',
      proteinG: snack.proteinG,
      carbsG: snack.carbsG,
      fatsG: snack.fatsG,
    };
    const nextItems = [...items, addedItem];
    setItems(nextItems);
    const nextP = currentP + snack.proteinG;
    const nextC = currentC + snack.carbsG;
    const nextF = currentF + snack.fatsG;
    setProteinG(String(nextP));
    setCarbsG(String(nextC));
    setFatsG(String(nextF));
    await commitMeal(
      'supplement_chosen',
      title ? `${title} + ${snack.title}` : `Repas + ${snack.title}`,
      nextP,
      nextC,
      nextF
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Analyse photo et enregistrement d’un repas
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Importez ou photographiez votre plat pour obtenir une analyse estimative
          des macronutriments, puis vérifiez et ajustez manuellement les valeurs
          avant validation.
        </p>
      </div>

      {/* Constant Manual Validation Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs sm:text-sm text-amber-950 dark:text-amber-100">
        <Info className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">
            Estimation photographique indicative — validation manuelle requise
          </p>
          <p className="mt-0.5 text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
            L’analyse d’une photo estime les aliments visibles mais ne mesure pas
            avec exactitude le poids réel, les huiles de cuisson ou les sauces
            cachées. Relisez et ajustez toujours les quantités manuellement pour
            obtenir un suivi précis.
          </p>
        </div>
      </div>

      {/* Meal Type Selector */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 sm:grid-cols-4">
        {(
          ['breakfast', 'lunch', 'dinner', 'snack'] as Array<
            'breakfast' | 'lunch' | 'dinner' | 'snack'
          >
        ).map((mt) => (
          <button
            key={mt}
            type="button"
            onClick={() => {
              setMealType(mt);
              setShowProteinDeficitAlert(false);
            }}
            className={`min-h-[44px] rounded-xl px-3 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              mealType === mt
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {mt === 'breakfast'
              ? 'Petit-déjeuner'
              : mt === 'lunch'
              ? 'Déjeuner'
              : mt === 'dinner'
              ? 'Dîner'
              : 'Collation'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Camera & Upload */}
        <section className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Photo du plat
            </h2>
            <div className="flex flex-wrap gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>Caméra</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Fermer
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>Importer</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          </div>

          {cameraError && (
            <p className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
              {cameraError}
            </p>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!cameraActive) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative overflow-hidden rounded-xl border aspect-[4/3] flex items-center justify-center transition-colors ${
              isDragging
                ? 'border-emerald-500 bg-emerald-950/40'
                : 'border-slate-200 dark:border-slate-700 bg-slate-900'
            }`}
          >
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={handleCapture}
                  className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2 text-sm font-semibold text-slate-900 shadow-lg cursor-pointer"
                >
                  <Camera className="h-4 w-4 text-emerald-700" />
                  <span>Analyser cette assiette</span>
                </button>
              </>
            ) : photoDataUrl ? (
              <>
                <img
                  src={photoDataUrl}
                  alt="Plat importé pour analyse des macronutriments"
                  className="h-full w-full object-cover"
                />
                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => runPhotoAnalysis(photoDataUrl)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900/85 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-slate-900 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Réanalyser</span>
                  </button>
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={clearPhoto}
                    aria-label="Retirer la photo"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-900/85 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-red-700 cursor-pointer disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="px-6 text-center text-slate-300">
                <Upload className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2.5 text-sm font-medium text-white">
                  Importez ou déposez une photo de votre plat
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Analyse estimative instantanée des protéines, glucides et lipides.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Choisir une photo</span>
                </button>
              </div>
            )}
          </div>

          {analyzing && (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs text-slate-700 dark:text-slate-300">
              <RefreshCw className="h-4 w-4 animate-spin text-emerald-700 dark:text-emerald-400" />
              <span>Analyse estimative des aliments et macronutriments en cours…</span>
            </div>
          )}

          {dietaryAlert &&
            dietaryAlert.toLowerCase() !== 'aucune' &&
            dietaryAlert.toLowerCase() !== 'ras' && (
              <div className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 p-3.5 text-xs text-red-900 dark:text-red-200">
                <p className="font-semibold">Alerte compatibilité profil :</p>
                <p className="mt-0.5">{dietaryAlert}</p>
              </div>
            )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 text-xs space-y-1.5">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Repère cible pour ce repas ({MEAL_TYPE_LABELS[mealType]})
            </p>
            <p className="font-mono-tabular text-slate-700 dark:text-slate-300">
              Protéines visées : {targetP} g · Glucides visés : {targetC} g
            </p>
            <p className="text-slate-600 dark:text-slate-400">
              Statut actuel :{' '}
              <span
                className={`font-semibold ${
                  isProteinInsufficient
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {mealStatusLabel}
              </span>
            </p>
          </div>
        </section>

        {/* Confirmation & Editable Breakdown */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 lg:col-span-7">
          <form onSubmit={handleSubmitMeal} className="space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Analyse estimative et validation manuelle
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {aiConfidenceNote ||
                  'Une estimation photographique reste indicative et nécessite une vérification manuelle des quantités avant enregistrement.'}
              </p>
            </div>

            {photoDataUrl && !analyzing && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Estimation des macronutriments du plat
                  </span>
                  {initialEstimate &&
                    (Math.abs(currentP - initialEstimate.proteinG) > 0.1 ||
                      Math.abs(currentC - initialEstimate.carbsG) > 0.1 ||
                      Math.abs(currentF - initialEstimate.fatsG) > 0.1) && (
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        Ajusté manuellement
                      </span>
                    )}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono-tabular">
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Protéines
                    </p>
                    <p className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                      {Math.round(currentP * 10) / 10} g
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Glucides
                    </p>
                    <p className="text-base font-bold text-amber-700 dark:text-amber-400">
                      {Math.round(currentC * 10) / 10} g
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Lipides
                    </p>
                    <p className="text-base font-bold text-sky-700 dark:text-sky-400">
                      {Math.round(currentF * 10) / 10} g
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Calories est.
                    </p>
                    <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {Math.round(currentP * 4 + currentC * 4 + currentF * 9)} kcal
                    </p>
                  </div>
                </div>
              </div>
            )}

            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Intitulé du repas
              </span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex. Pavé de saumon, riz basmati et haricots verts"
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
              />
            </label>

            {/* Editable Items List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Aliments détectés / détaillés ({items.length})
                </span>
                <button
                  type="button"
                  onClick={addEmptyItem}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Ajouter un aliment</span>
                </button>
              </div>

              {items.length > 0 && (
                <div className="space-y-2">
                  <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span className="col-span-4">Aliment</span>
                    <span className="col-span-2">Grammes</span>
                    <span className="col-span-2">Prot. (g)</span>
                    <span className="col-span-2">Gluc. (g)</span>
                    <span className="col-span-2">Lip. (g)</span>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {items.map((item, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-2.5 items-center"
                      >
                        <div className="col-span-12 sm:col-span-4 space-y-0.5">
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              handleItemChange(idx, 'name', e.target.value)
                            }
                            aria-label="Nom de l'aliment"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                            placeholder="Aliment"
                          />
                          {item.handEquivalent && (
                            <p className="px-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              Repère main : {item.handEquivalent}
                            </p>
                          )}
                        </div>
                        <input
                          type="number"
                          value={item.estimatedGrams}
                          onChange={(e) =>
                            handleItemChange(idx, 'estimatedGrams', e.target.value)
                          }
                          aria-label="Grammes"
                          className="col-span-3 sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-slate-100"
                          title="Grammes"
                        />
                        <input
                          type="number"
                          value={item.proteinG}
                          onChange={(e) =>
                            handleItemChange(idx, 'proteinG', e.target.value)
                          }
                          aria-label="Protéines (g)"
                          className="col-span-3 sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-slate-100"
                          title="Protéines (g)"
                        />
                        <input
                          type="number"
                          value={item.carbsG}
                          onChange={(e) =>
                            handleItemChange(idx, 'carbsG', e.target.value)
                          }
                          aria-label="Glucides (g)"
                          className="col-span-2 sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-slate-100"
                          title="Glucides (g)"
                        />
                        <div className="col-span-4 sm:col-span-2 flex items-center justify-end gap-1">
                          <input
                            type="number"
                            value={item.fatsG}
                            onChange={(e) =>
                              handleItemChange(idx, 'fatsG', e.target.value)
                            }
                            aria-label="Lipides (g)"
                            className="w-14 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-slate-100"
                            title="Lipides (g)"
                          />
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            aria-label="Supprimer aliment"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Totals Inputs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Protéines (g)
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Glucides (g)
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={carbsG}
                  onChange={(e) => setCarbsG(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Lipides (g)
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={fatsG}
                  onChange={(e) => setFatsG(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Légumes (mains)
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={veggiesPortions}
                  onChange={(e) => setVeggiesPortions(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            {photoDataUrl && (
              <label className="flex items-start gap-3 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-950 dark:text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmedAccurate}
                  onChange={(e) => setConfirmedAccurate(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-amber-400 text-emerald-700"
                />
                <span>
                  Je comprends que cette estimation photo est indicative et je
                  confirme avoir vérifié ou ajusté manuellement les aliments et
                  macronutriments pour plus de précision.
                </span>
              </label>
            )}

            {/* Protein Deficit 3-Choice Alert */}
            {showProteinDeficitAlert && (
              <div className="rounded-2xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-red-950 dark:text-red-200">
                      Alerte protéines insuffisantes ({Math.round(currentP)} g
                      sur {targetP} g attendus)
                    </h3>
                    <p className="mt-1 text-xs text-red-800 dark:text-red-300">
                      Choisissez comment compenser cet écart protéique avant de
                      valider ce repas :
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleImmediateProteinBoost}
                    className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2.5 text-left text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    1. Compléter immédiatement le repas (+
                    {Math.max(20, Math.round(targetP - currentP))} g de
                    protéines)
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => commitMeal('deferred_next_meal')}
                    className="min-h-[44px] rounded-xl border border-red-300 dark:border-red-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-left text-xs font-semibold text-red-900 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-950/60 cursor-pointer"
                  >
                    2. Reporter le complément au repas suivant (déclenche une
                    alerte visible pour modifier sa composition)
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setShowComplementPicker((v) => !v)}
                    className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-left text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    3. Choisir un complément protéiné dans la liste adaptée à
                    mon profil
                  </button>
                </div>

                {showComplementPicker && (
                  <div className="space-y-2 border-t border-red-200 dark:border-red-800/70 pt-3">
                    <p className="text-xs font-medium text-red-950 dark:text-red-200">
                      Sélectionnez un complément ou aliment adapté :
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-56 overflow-y-auto">
                      {proteinSnacks.map((snack) => (
                        <button
                          key={snack.id}
                          type="button"
                          onClick={() => handleSelectProteinComplement(snack)}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-left hover:border-emerald-600 cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {snack.title}
                          </p>
                          <p className="mt-0.5 font-mono-tabular text-[11px] text-emerald-700 dark:text-emerald-400">
                            +{snack.proteinG} g protéines
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              <span>
                {saving
                  ? 'Enregistrement…'
                  : 'Confirmer et enregistrer le repas'}
              </span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
