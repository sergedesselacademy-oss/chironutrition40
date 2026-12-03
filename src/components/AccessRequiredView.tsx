import React from 'react';
import { Check, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { TesterCodeButton } from './TesterCodeButton';

interface AccessRequiredViewProps {
  onBackToProfile?: () => void;
}

export const AccessRequiredView: React.FC<AccessRequiredViewProps> = ({
  onBackToProfile,
}) => {
  const { refreshMe } = useAuth();

  return (
    <div className="mx-auto max-w-2xl py-4 sm:py-8">
      <div className="overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="border-b border-slate-100 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 px-6 py-8 text-white sm:px-10">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/30">
            <KeyRound className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs font-medium tracking-wide text-emerald-300">
            CHIRONUTRITION
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl [text-wrap:balance]">
            Accès membre requis
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Saisissez votre code d&apos;accès client ou testeur pour activer votre
            tableau de bord, le scan de la main et le suivi complet de vos repas.
          </p>
        </div>

        <div className="space-y-6 p-6 sm:p-10">
          <ul className="grid grid-cols-1 gap-3 text-sm text-slate-700 dark:text-slate-300 sm:grid-cols-2">
            <li className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>Méthode et calibration morphologique personnalisée</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>Analyse photo et suivi illimité des repas</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>Bilan complet de la journée &amp; hydratation</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>Progression sur 7 jours &amp; favoris</span>
            </li>
          </ul>

          <div className="space-y-3 pt-2">
            <TesterCodeButton
              mode="authenticated"
              fullWidth
              onRedeemedAuthenticated={refreshMe}
            />

            {onBackToProfile && (
              <button
                type="button"
                onClick={onBackToProfile}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Revenir à mon profil
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
