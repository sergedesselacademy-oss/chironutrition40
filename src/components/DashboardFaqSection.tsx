import React, { useState } from 'react';
import { ChevronDown, Hand, HelpCircle } from 'lucide-react';
import type { DailyTargets } from '../types';

interface DashboardFaqSectionProps {
  targets: DailyTargets;
  onNavigateToHandScan: () => void;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  practicalTip: string;
  showHandScanLink?: boolean;
}

export const DashboardFaqSection: React.FC<DashboardFaqSectionProps> = ({
  targets,
  onNavigateToHandScan,
}) => {
  const [openId, setOpenId] = useState<string>('plateau-first-step');

  const items: FaqItem[] = [
    {
      id: 'plateau-first-step',
      question:
        'Ma progression stagne depuis 10 à 14 jours : quelle portion ajuster en priorité ?',
      answer:
        'Avant de réduire vos quantités, vérifiez d’abord votre régularité réelle sur les 7 derniers jours (repas conformes, collations incluses, hydratation et sommeil). Si la discipline est déjà au rendez-vous, ne modifiez qu’une seule variable à la fois pendant 10 jours afin d’observer l’impact réel sans fatiguer votre métabolisme.',
      practicalTip:
        'En perte de masse grasse : retirez l’équivalent d’un demi-poing fermé de glucides (~20 g) uniquement sur les jours sans sport, ou vérifiez les graisses de cuisson ajoutées.',
    },
    {
      id: 'keep-protein-anchor',
      question:
        'Faut-il diminuer la main à plat de protéines lorsque le poids ne bouge plus ?',
      answer:
        `Non. Votre socle protéique (2 g/kg, soit ${targets.proteinG} g/jour) protège la masse musculaire, soutient la récupération et maintient la satiété. Réduire les protéines pendant un plateau augmente surtout les fringales et freine la dépense énergétique.`,
      practicalTip:
        'Si vous manquez régulièrement votre ration malgré des assiettes pleines, privilégiez des morceaux plus maigres ou complétez avec une collation protéinée ciblée plutôt que d’augmenter les lipides.',
    },
    {
      id: 'carbs-cycling-plateau',
      question:
        'Comment adapter la portion de glucides (poing fermé) sans manquer d’énergie à l’entraînement ?',
      answer:
        `Conservez votre apport principal de glucides au dîner (${targets.mealDistribution.dinner.carbsG} g recommandés) et réservez le bonus de +20 à 30 g exclusivement aux jours d’entraînement. Les jours de repos, si votre progression stagne, réduisez légèrement la hauteur du poing de féculents et compensez par une main ouverte en étoile supplémentaire de légumes.`,
      practicalTip:
        'Garder le poing complet autour des séances préserve la qualité de l’entraînement tout en créant un léger déficit hebdomadaire sur les journées sédentaires.',
    },
    {
      id: 'hidden-lipids-thumb',
      question:
        'Pourquoi la première phalange du pouce (lipides) débloque-t-elle souvent un palier ?',
      answer:
        `À 9 kcal par gramme, les lipides concentrent beaucoup d’énergie dans un très petit volume. Une demi-cuillère d’huile en plus ou une poignée de oléagineux hors mesure peut facilement ajouter 120 à 180 kcal par jour et masquer votre déficit. Restez dans votre fourchette personnalisée (${targets.fatsMinG} à ${targets.fatsMaxG} g/jour, cible ${targets.fatsG} g).`,
      practicalTip:
        'Comparez systématiquement beurre, sauces et huiles à la première phalange du pouce (ou à une demi-tasse à café transparente d’huile) avant de servir.',
    },
    {
      id: 'recalibrate-hand',
      question:
        'Quand faut-il recalibrer mes repères de la main dans Scan Main ?',
      answer:
        'Avec l’habitude, les portions ont tendance à s’élargir légèrement sans s’en rendre compte (poing plus bombé, escalope plus épaisse). Refaire un scan de la main toutes les 3 à 4 semaines ou après une variation de poids de plus de 3 kg permet de réaligner vos estimations visuelles.',
      practicalTip:
        'Consultez l’onglet Historique dans Scan Main pour vérifier si vos validations manuelles dérivent par rapport à vos premières mesures.',
      showHandScanLink: true,
    },
  ];

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? '' : id));
  };

  return (
    <section
      aria-labelledby="dashboard-faq-title"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
    >
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <HelpCircle className="h-4 w-4" />
          <span>Questions fréquentes</span>
        </div>
        <h2
          id="dashboard-faq-title"
          className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 sm:text-xl"
        >
          Ajuster ses portions en cas de progression stagnante
        </h2>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 max-w-3xl">
          Conseils pédagogiques pour corriger vos repères visuels et vos apports
          quotidiens lorsque l’évolution de votre poids ou de votre tour de
          taille marque une pause.
        </p>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
        {items.map((item, index) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${item.id}`}
                onClick={() => toggleItem(item.id)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-100/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span className="flex items-baseline gap-3">
                  <span className="font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                    0{index + 1}.
                  </span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.question}
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-emerald-700 dark:text-emerald-400' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div
                  id={`faq-panel-${item.id}`}
                  className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 space-y-3"
                >
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {item.answer}
                  </p>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Réflexe pratique :{' '}
                    </span>
                    {item.practicalTip}
                  </div>
                  {item.showHandScanLink && (
                    <div>
                      <button
                        type="button"
                        onClick={onNavigateToHandScan}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        <Hand className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>Recalibrer mes repères dans Scan Main</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
