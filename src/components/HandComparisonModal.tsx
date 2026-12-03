import React, { useEffect, useState } from 'react';
import { Camera, Check, Eye, X } from 'lucide-react';
import type { HandCategory, HandPortionEducationCard } from '../types';

interface HandComparisonModalProps {
  isOpen: boolean;
  initialCategory?: HandCategory;
  educationCards?: HandPortionEducationCard[];
  onClose: () => void;
  onNavigateToHandScan: () => void;
}

interface VisualCompareItem {
  category: HandCategory;
  label: string;
  gestureTitle: string;
  postureRule: string;
  calibrationTip: string;
  variants: Array<{
    id: string;
    label: string;
    image: string;
    alt: string;
    foodLabel: string;
    approxWeight: string;
  }>;
}

const VISUAL_COMPARISONS: VisualCompareItem[] = [
  {
    category: 'protein',
    label: 'Protéines',
    gestureTitle: 'Main à plat, doigts serrés (du poignet aux pointes)',
    postureRule:
      'Comparez la longueur et l’épaisseur de votre paume + doigts serrés à celle de la pièce protéinée.',
    calibrationTip:
      'Une portion équivaut à l’emprise complète de votre main (environ 1,5 à 2 cm d’épaisseur), soit ~28 à 38 g de protéines nettes.',
    variants: [
      {
        id: 'chicken',
        label: 'Blanc de poulet',
        image: '/src/assets/images/hand_protein_chicken_compare_1795598155775.jpg',
        alt: 'Comparatif à taille réelle : main à plat doigts serrés à côté d’un blanc de poulet grillé',
        foodLabel: '1 gros blanc de poulet grillé (taille réelle)',
        approxWeight: '≈ 150 – 170 g cuit',
      },
      {
        id: 'steak',
        label: 'Steak grillé',
        image: '/src/assets/images/hand_protein_steak_compare_1795593053918.jpg',
        alt: 'Comparatif à taille réelle : main à plat doigts serrés à côté d’un steak grillé',
        foodLabel: '1 bon steak / pavé de bœuf (taille réelle)',
        approxWeight: '≈ 150 – 170 g cuit',
      },
    ],
  },
  {
    category: 'carbs',
    label: 'Glucides',
    gestureTitle: 'Poing fermé posé sur l’éminence hypothénar',
    postureRule:
      'Posez le poing fermé sur la table côté petit doigt (éminence hypothénar), pouce visible refermant la main.',
    calibrationTip:
      'Le volume global de votre poing fermé correspond à un petit bol de riz cuit ou de féculents (environ 35 à 50 g de glucides nets).',
    variants: [
      {
        id: 'rice',
        label: 'Riz cuit',
        image: '/src/assets/images/hand_carbs_rice_compare_1795593054846.jpg',
        alt: 'Comparatif à taille réelle : poing fermé en appui hypothénar à côté d’un bol de riz cuit',
        foodLabel: '1 bol de riz cuit à volume équivalent au poing',
        approxWeight: '≈ 150 – 180 g cuit',
      },
    ],
  },
  {
    category: 'veggies',
    label: 'Légumes & crudités',
    gestureTitle: 'Main ouverte à plat, doigts écartés en étoile',
    postureRule:
      'Écartez les cinq doigts au maximum : la surface couverte représente le volume minimal d’une assiette de légumes.',
    calibrationTip:
      'Les légumes sont peu denses en énergie : remplissez généreusement l’assiette à l’échelle de votre main déployée.',
    variants: [
      {
        id: 'salad',
        label: 'Crudités & légumes',
        image: '/src/assets/images/hand_veggies_salad_compare_1795593055071.jpg',
        alt: 'Comparatif à taille réelle : main ouverte en étoile à côté d’une assiette de crudités et légumes',
        foodLabel: '1 large assiette de crudités et légumes variés',
        approxWeight: '≈ 180 – 240 g',
      },
    ],
  },
  {
    category: 'fats',
    label: 'Lipides',
    gestureTitle: 'Première phalange du pouce',
    postureRule:
      'Observez la longueur et l’épaisseur de la première phalange de votre pouce pour doser vos matières grasses.',
    calibrationTip:
      'Très denses (9 kcal/g), les lipides se dosent avec précision : 1 phalange équivaut à une noix de beurre ou une demi-tasse à café transparente d’huile.',
    variants: [
      {
        id: 'butter-oil',
        label: 'Beurre / Huile',
        image: '/src/assets/images/hand_fats_butter_oil_compare_1795593056055.jpg',
        alt: 'Comparatif à taille réelle : première phalange du pouce à côté d’une noix de beurre et d’une demi-tasse à café d’huile',
        foodLabel: '1 grosse noix de beurre ou ½ tasse à café d’huile',
        approxWeight: '≈ 10 – 15 g de lipides',
      },
    ],
  },
];

export const HandComparisonModal: React.FC<HandComparisonModalProps> = ({
  isOpen,
  initialCategory = 'protein',
  educationCards,
  onClose,
  onNavigateToHandScan,
}) => {
  const [activeCategory, setActiveCategory] =
    useState<HandCategory>(initialCategory);
  const [proteinVariantId, setProteinVariantId] = useState<'chicken' | 'steak'>(
    'chicken'
  );

  useEffect(() => {
    if (isOpen) {
      setActiveCategory(initialCategory);
    }
  }, [isOpen, initialCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const current =
    VISUAL_COMPARISONS.find((v) => v.category === activeCategory) ||
    VISUAL_COMPARISONS[0];
  const activeVariant =
    current.category === 'protein'
      ? current.variants.find((v) => v.id === proteinVariantId) ||
        current.variants[0]
      : current.variants[0];

  const matchingEdu = educationCards?.find(
    (c) => c.category === current.category
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hand-comparison-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4 sm:px-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Eye className="h-4 w-4" />
              <span>Repères visuels comparatifs à taille réelle</span>
            </div>
            <h2
              id="hand-comparison-modal-title"
              className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-slate-100 sm:text-2xl"
            >
              Calibrer vos estimations main vs aliment
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
            aria-label="Fermer la fenêtre"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-6 space-y-5 sm:p-8">
          {/* Category Tabs */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-1.5 sm:grid-cols-4">
            {VISUAL_COMPARISONS.map((item) => {
              const selected = item.category === current.category;
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => setActiveCategory(item.category)}
                  className={`min-h-[40px] rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Photo Column */}
            <div className="space-y-3 lg:col-span-7">
              {current.category === 'protein' && current.variants.length > 1 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Choisir l’aliment comparatif :
                  </span>
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1">
                    {current.variants.map((variant) => (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() =>
                          setProteinVariantId(variant.id as 'chicken' | 'steak')
                        }
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                          activeVariant.id === variant.id
                            ? 'bg-emerald-700 text-white'
                            : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {variant.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 aspect-[4/3]">
                <img
                  src={activeVariant.image}
                  alt={activeVariant.alt}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {activeVariant.foodLabel}
                </span>
                <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                  {activeVariant.approxWeight}
                </span>
              </div>
            </div>

            {/* Educational Details Column */}
            <div className="space-y-4 lg:col-span-5">
              <div>
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Geste de référence · {current.label}
                </p>
                <h3 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {current.gestureTitle}
                </h3>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Comment comparer :</p>
                <p>{current.postureRule}</p>
                <p className="text-slate-600 dark:text-slate-400">{current.calibrationTip}</p>
              </div>

              {matchingEdu && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-emerald-950 dark:text-emerald-200">
                      Votre repère personnel
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-emerald-800 dark:text-emerald-400">
                      {matchingEdu.portionCountLabel}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-emerald-950 dark:text-emerald-200/90">
                    {matchingEdu.whyThisPortion}
                  </p>
                  <p className="flex items-center gap-1.5 font-mono-tabular text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {matchingEdu.isCalibrated
                        ? `Calibré sur votre main : ~${matchingEdu.portionGramsRef} g / portion`
                        : `Base indicative : ~${matchingEdu.portionGramsRef} g / portion`}
                    </span>
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateToHandScan();
                  }}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>Scanner ma main pour calibrer</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Fermer l’aperçu
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
