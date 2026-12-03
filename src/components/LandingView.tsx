import React, { useRef, useState } from 'react';
import {
  Camera,
  Dumbbell,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { TesterCodeButton } from './TesterCodeButton';
import { ThemeToggleButton } from './ThemeToggleButton';

const HERO_IMG = '/src/assets/images/hero_chironutrition_1795592189836.jpg';

const PUBLIC_PILLARS = [
  {
    index: '01 · Sur mesure',
    title: 'Calibré selon votre profil',
    description:
      'Vos objectifs s’ajustent automatiquement à votre morphologie, votre rythme quotidien et votre niveau d’activité physique.',
  },
  {
    index: '02 · Simplicité visuelle',
    title: 'Libéré de la pesée systématique',
    description:
      'Découvrez une méthode visuelle intuitive et vos repères personnalisés dès l’activation de votre accès privé.',
  },
  {
    index: '03 · Suivi continu',
    title: 'Équilibre & progression sur 7 jours',
    description:
      'Suivez vos repas, vos favoris, votre hydratation et votre régularité au quotidien dans une interface claire.',
  },
];

export const LandingView: React.FC = () => {
  const {
    loginWithAccessCode,
    claimInitialAdmin,
    bootstrapStatus,
    authError,
  } = useAuth();
  const [codePromptOpen, setCodePromptOpen] = useState(true);
  const [codeFocusTrigger, setCodeFocusTrigger] = useState(0);
  const [adminSetupOpen, setAdminSetupOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminErr, setAdminErr] = useState<string | null>(null);
  const codeSectionRef = useRef<HTMLDivElement | null>(null);

  const openAccessCodeFlow = () => {
    setCodePromptOpen(true);
    setCodeFocusTrigger((prev) => prev + 1);
    codeSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  const canShowAdminClaim =
    Boolean(bootstrapStatus) &&
    bootstrapStatus?.supabaseReady !== false &&
    !bootstrapStatus?.adminClaimed &&
    !bootstrapStatus?.adminPasscodeConfigured;

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminBusy(true);
    setAdminErr(null);
    try {
      await claimInitialAdmin({
        email: adminEmail.trim(),
        password: adminPassword,
      });
    } catch (err: any) {
      setAdminErr(err?.message || 'Impossible de créer le compte administrateur.');
    } finally {
      setAdminBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-150">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#accueil"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            CHIRONUTRITION
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#approche"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Approche
            </a>
            <a
              href="#organisation"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Organisation
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggleButton />
            <button
              type="button"
              onClick={openAccessCodeFlow}
              className="min-h-[40px] rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Se connecter
            </button>
          </div>
        </div>
      </header>

      <main id="accueil">
        {/* Hero Split */}
        <section className="mx-auto max-w-7xl px-4 pt-10 pb-12 sm:px-6 lg:px-8 lg:pt-16 lg:pb-14">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <p className="text-xs font-medium tracking-wide text-emerald-700 dark:text-emerald-400">
                  Accompagnement nutritionnel personnalisé · Espace privé
                </p>
                <h1
                  className="mt-4 font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', lineHeight: 1.08 }}
                >
                  Retrouvez l’équilibre alimentaire sans contrainte.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  CHIRONUTRITION réunit vos repères personnalisés, l’analyse
                  assistée de vos assiettes et votre suivi quotidien dans un
                  espace clair et structuré. Activez votre code d’accès pour
                  entrer dans l’application complète.
                </p>

                {authError && (
                  <div className="mt-4 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/50 p-4 text-sm text-amber-950 dark:text-amber-200">
                    {authError}
                  </div>
                )}

                <div
                  ref={codeSectionRef}
                  className="mt-8 flex flex-col items-start gap-3"
                >
                  <TesterCodeButton
                    mode="landing"
                    variant="primary"
                    open={codePromptOpen}
                    onOpenChange={(nextOpen) => {
                      setCodePromptOpen(nextOpen);
                      if (nextOpen) {
                        setCodeFocusTrigger((prev) => prev + 1);
                      }
                    }}
                    focusTrigger={codeFocusTrigger}
                    onActivateBeforeLogin={async (payload) => {
                      await loginWithAccessCode(payload);
                    }}
                  />

                  {canShowAdminClaim && (
                    <div className="w-full max-w-md pt-1">
                      {!adminSetupOpen ? (
                        <button
                          type="button"
                          onClick={() => setAdminSetupOpen(true)}
                          className="text-xs font-medium text-slate-500 dark:text-slate-400 underline underline-offset-4 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                        >
                          Configuration initiale administrateur
                        </button>
                      ) : (
                        <form
                          onSubmit={handleClaimAdmin}
                          className="mt-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                        >
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            Créer le compte administrateur initial
                          </p>
                          <input
                            type="email"
                            required
                            value={adminEmail}
                            onChange={(e) => setAdminEmail(e.target.value)}
                            aria-label="E-mail administrateur"
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                          />
                          <input
                            type="password"
                            required
                            value={adminPassword}
                            onChange={(e) => setAdminPassword(e.target.value)}
                            aria-label="Mot de passe administrateur"
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                          />
                          {adminErr && (
                            <p className="text-xs text-red-700 dark:text-red-400">
                              {adminErr}
                            </p>
                          )}
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              disabled={adminBusy}
                              className="rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                            >
                              {adminBusy ? 'Création…' : 'Activer l’admin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setAdminSetupOpen(false)}
                              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-10 border-t border-slate-200 dark:border-slate-800 pt-5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>Halal, Casher, Végan</span>
                <span aria-hidden="true">·</span>
                <span>Sans lactose &amp; Sans gluten</span>
                <span aria-hidden="true">·</span>
                <span>Validation humaine obligatoire</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900 sm:h-96 lg:h-full lg:min-h-[420px]">
                <img
                  src={HERO_IMG}
                  alt="Assiette équilibrée CHIRONUTRITION"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-6 text-white">
                  <p className="text-xs font-medium text-emerald-300">
                    Espace privé CHIRONUTRITION
                  </p>
                  <p className="mt-1 text-sm font-medium">
                    Votre méthode personnalisée, vos repères et votre bilan quotidien s’activent après saisie de votre code d’accès.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 3-Pillar Benefit Strip */}
          <div
            id="approche"
            className="mt-10 grid grid-cols-1 gap-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 md:grid-cols-3"
          >
            {PUBLIC_PILLARS.map((pillar) => (
              <div key={pillar.index} className="space-y-1.5">
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {pillar.index}
                </p>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {pillar.title}
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Organization & Features */}
        <section
          id="organisation"
          className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl [text-wrap:balance]">
                  Une organisation conçue pour la régularité réelle
                </h2>
                <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
                  L’application s’adapte à votre profil, à vos préférences
                  alimentaires et à votre calendrier sportif dès l’activation de
                  votre code d’accès.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-5">
                  <Camera className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="mt-3 font-semibold text-slate-900 dark:text-slate-100">
                    Analyse photo avec confirmation
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Importez ou photographiez une assiette pour estimer les
                    macronutriments et confirmez toujours les quantités réelles.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-5">
                  <SlidersHorizontal className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="mt-3 font-semibold text-slate-900 dark:text-slate-100">
                    Calibration guidée réservée
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Accédez à la méthode complète et calibrez vos repères
                    personnels directement dans votre espace membre.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-5">
                  <Dumbbell className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="mt-3 font-semibold text-slate-900 dark:text-slate-100">
                    Suivi dynamique &amp; hydratation
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Adaptez votre suivi quotidien et votre hydratation selon votre
                    niveau d’activité et vos jours d’entraînement.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-5">
                  <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="mt-3 font-semibold text-slate-900 dark:text-slate-100">
                    Respect strict de vos exclusions
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Halal, Casher, Végan, intolérance au lactose et intolérance
                    au gluten filtrent automatiquement vos suggestions.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
            CHIRONUTRITION
          </span>
          <span>
            Application de suivi nutritionnel personnalisé · Outil d’accompagnement ne se substituant pas à un avis médical.
          </span>
        </div>
      </footer>
    </div>
  );
};
