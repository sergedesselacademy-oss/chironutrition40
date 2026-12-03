import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, LogOut, Save } from 'lucide-react';
import { apiFetch, downloadAuthenticatedCsv } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { TesterCodeButton } from './TesterCodeButton';

interface ProfileOnboardingViewProps {
  onSaved?: () => void;
}

export const ProfileOnboardingView: React.FC<ProfileOnboardingViewProps> = ({
  onSaved,
}) => {
  const { profile, access, refreshMe, logout } = useAuth();
  const hasMethodAccess = Boolean(access?.hasAccess);

  const [firstName, setFirstName] = useState(profile?.firstName ?? '');
  const [lastName, setLastName] = useState(profile?.lastName ?? '');
  const [age, setAge] = useState(String(profile?.age ?? 30));
  const [heightCm, setHeightCm] = useState(String(profile?.heightCm ?? 175));
  const [weightKg, setWeightKg] = useState(String(profile?.weightKg ?? 72));
  const [waistCm, setWaistCm] = useState(String(profile?.waistCm ?? 82));
  const [activityLevel, setActivityLevel] = useState(
    profile?.activityLevel ?? 'moderate'
  );
  const [sportFrequency, setSportFrequency] = useState(
    profile?.sportFrequency ?? '3-4'
  );
  const [personalGoal, setPersonalGoal] = useState(
    profile?.personalGoal ?? 'maintenance'
  );
  const [lipidsRatio, setLipidsRatio] = useState(
    String(profile?.lipidsRatio ?? 1.2)
  );

  const [dietaryHalal, setDietaryHalal] = useState(
    profile?.dietaryHalal ?? false
  );
  const [dietaryKosher, setDietaryKosher] = useState(
    profile?.dietaryKosher ?? false
  );
  const [dietaryVegan, setDietaryVegan] = useState(
    profile?.dietaryVegan ?? false
  );
  const [intoleranceLactose, setIntoleranceLactose] = useState(
    profile?.intoleranceLactose ?? false
  );
  const [intoleranceGluten, setIntoleranceGluten] = useState(
    profile?.intoleranceGluten ?? false
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  const [exportSummary, setExportSummary] = useState<{
    mealsCount: number;
    handMeasurementsCount: number;
    totalCount: number;
  } | null>(null);
  const [exportingScope, setExportingScope] = useState<
    'all' | 'meals' | 'hand' | null
  >(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{
      mealsCount: number;
      handMeasurementsCount: number;
      totalCount: number;
    }>('/api/export/summary')
      .then((data) => {
        if (!cancelled) setExportSummary(data);
      })
      .catch(() => {
        // non-blocking
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleExportCsv = async (scope: 'all' | 'meals' | 'hand') => {
    setExportingScope(scope);
    setExportNotice(null);
    setExportError(null);
    const today = new Date().toISOString().slice(0, 10);
    const fallbackNames = {
      all: `chironutrition-suivi-complet-${today}.csv`,
      meals: `chironutrition-repas-${today}.csv`,
      hand: `chironutrition-mesures-main-${today}.csv`,
    };
    try {
      const rowCount = await downloadAuthenticatedCsv(
        `/api/export/csv?scope=${scope}`,
        fallbackNames[scope]
      );
      setExportNotice(
        `Export CSV téléchargé (${rowCount} ligne${rowCount > 1 ? 's' : ''} de données).`
      );
    } catch (err: any) {
      setExportError(
        err?.message || 'Impossible de générer le fichier CSV.'
      );
    } finally {
      setExportingScope(null);
    }
  };

  const previewWeight = Math.max(35, Number(weightKg) || 70);
  const previewLipids = Math.min(1.5, Math.max(1.0, Number(lipidsRatio) || 1.2));
  const previewProtein = Math.round(previewWeight * 2);
  const previewCarbs = Math.round(previewWeight * 2.5);
  const previewFats = Math.round(previewWeight * previewLipids);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedBanner(false);
    setSaving(true);
    try {
      await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          firstName,
          lastName,
          age: Number(age),
          heightCm: Number(heightCm),
          weightKg: Number(weightKg),
          waistCm: Number(waistCm),
          activityLevel,
          sportFrequency,
          personalGoal,
          dietaryHalal,
          dietaryKosher,
          dietaryVegan,
          intoleranceLactose,
          intoleranceGluten,
          lipidsRatio: Number(lipidsRatio),
        }),
      });
      await refreshMe();
      setSavedBanner(true);
      onSaved?.();
    } catch (err: any) {
      setError(err.message || 'Impossible d’enregistrer le profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          {profile?.profileCompleted
            ? 'Mon profil morphologique et alimentaire'
            : 'Finaliser votre inscription CHIRONUTRITION'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Ces informations permettent de calculer vos objectifs nutritionnels
          journaliers et d’adapter automatiquement toutes les propositions de
          repas et de collations.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Identity & Anthropometry */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Identité et données corporelles
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Prénom *</span>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Camille"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Nom *</span>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Dupont"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Âge (ans) *</span>
                <input
                  type="number"
                  min={14}
                  max={105}
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Taille (cm) *</span>
                <input
                  type="number"
                  min={120}
                  max={230}
                  step="0.5"
                  required
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Poids (kg) *</span>
                <input
                  type="number"
                  min={35}
                  max={250}
                  step="0.1"
                  required
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tour de taille (cm) *
                </span>
                <input
                  type="number"
                  min={45}
                  max={200}
                  step="0.5"
                  required
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* Activity & Goal */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Activité physique et objectif personnel
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Activité quotidienne
                </span>
                <select
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                >
                  <option value="sedentary">Sédentaire (bureau)</option>
                  <option value="light">Légèrement actif</option>
                  <option value="moderate">Modérément actif</option>
                  <option value="active">Très actif</option>
                  <option value="athlete">Athlète / Métier physique</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Fréquence sportive
                </span>
                <select
                  value={sportFrequency}
                  onChange={(e) => setSportFrequency(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                >
                  <option value="0">0 séance / semaine</option>
                  <option value="1-2">1 à 2 séances / semaine</option>
                  <option value="3-4">3 à 4 séances / semaine</option>
                  <option value="5+">5 séances et plus / semaine</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Objectif personnel
                </span>
                <select
                  value={personalGoal}
                  onChange={(e) => setPersonalGoal(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                >
                  <option value="fat_loss">Perte de masse grasse</option>
                  <option value="maintenance">Équilibre &amp; maintien</option>
                  <option value="muscle_gain">Prise de masse musculaire</option>
                  <option value="performance">Performance sportive</option>
                </select>
              </label>
            </div>

            {hasMethodAccess && (
              <div className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Ratio cible de lipides (1,0 à 1,5 g / kg / jour)
                  </span>
                  <span className="font-mono-tabular text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    {previewLipids.toFixed(1)} g / kg
                  </span>
                </div>
                <input
                  type="range"
                  min="1.0"
                  max="1.5"
                  step="0.1"
                  value={lipidsRatio}
                  onChange={(e) => setLipidsRatio(e.target.value)}
                  className="mt-2 w-full accent-emerald-700 dark:accent-emerald-500 cursor-pointer"
                />
              </div>
            )}
          </section>

          {/* Dietary Preferences & Exclusions */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Préférences et exclusions alimentaires
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Les suggestions de petit-déjeuner, repas et collations protéinées
              seront filtrées selon vos sélections.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  label: 'Halal',
                  desc: 'Exclusion des produits non conformes Halal',
                  checked: dietaryHalal,
                  toggle: () => setDietaryHalal((v) => !v),
                },
                {
                  label: 'Casher',
                  desc: 'Respect des règles alimentaires Casher',
                  checked: dietaryKosher,
                  toggle: () => setDietaryKosher((v) => !v),
                },
                {
                  label: 'Végan',
                  desc: '100 % végétal, aucune source animale',
                  checked: dietaryVegan,
                  toggle: () => setDietaryVegan((v) => !v),
                },
                {
                  label: 'Intolérance au lactose et produits laitiers',
                  desc: 'Exclusion lait, yaourts laitiers, whey classique',
                  checked: intoleranceLactose,
                  toggle: () => setIntoleranceLactose((v) => !v),
                },
                {
                  label: 'Intolérance au gluten (sans blé)',
                  desc: 'Exclusion du blé et des aliments qui en contiennent',
                  checked: intoleranceGluten,
                  toggle: () => setIntoleranceGluten((v) => !v),
                },
              ].map((pref) => (
                <label
                  key={pref.label}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                    pref.checked
                      ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/35'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={pref.checked}
                    onChange={pref.toggle}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-600"
                  />
                  <div>
                    <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                      {pref.label}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {pref.desc}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </section>
        </div>

        {/* Live Calculation Summary Column */}
        <div className="space-y-4 lg:col-span-4">
          <div className="sticky top-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            {hasMethodAccess ? (
              <>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Vos objectifs journaliers calculés
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Calcul automatique basé sur {previewWeight} kg
                </p>

                <dl className="mt-5 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-600 dark:text-slate-400">Protéines (2 g/kg)</dt>
                    <dd className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {previewProtein} g / jour
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-600 dark:text-slate-400">Glucides (2,5 g/kg)</dt>
                    <dd className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {previewCarbs} g / jour
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-600 dark:text-slate-400">
                      Lipides ({previewLipids.toFixed(1)} g/kg)
                    </dt>
                    <dd className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {previewFats} g / jour
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-600 dark:text-slate-400">Apport estimé</dt>
                    <dd className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                      {previewProtein * 4 + previewCarbs * 4 + previewFats * 9} kcal
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Méthode &amp; objectifs réservés
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Saisissez votre code d&apos;accès client ou testeur pour débloquer
                  la méthode, vos repères de portions et le calcul détaillé de
                  vos objectifs.
                </p>
                <div className="mt-4">
                  <TesterCodeButton
                    mode="authenticated"
                    fullWidth
                    onRedeemedAuthenticated={refreshMe}
                  />
                </div>
              </>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200">
                {error}
              </div>
            )}

            {savedBanner && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Profil enregistré dans votre espace personnel.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>
                {saving
                  ? 'Enregistrement…'
                  : profile?.profileCompleted
                  ? 'Mettre à jour mon profil'
                  : 'Enregistrer et continuer'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {access?.source === 'client' && access.hasAccess && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-6 py-4 text-sm text-emerald-950 dark:text-emerald-200">
          <p className="font-semibold">
            Accès client intégral actif · Accès illimité
          </p>
          <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
            Toutes les fonctionnalités CHIRONUTRITION sont débloquées sur votre compte.
          </p>
        </div>
      )}

      {access?.source === 'tester_code' && access.hasAccess && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-6 py-4 text-sm text-emerald-950 dark:text-emerald-200">
          <p className="font-semibold">
            Accès intégral testeur actif · {access.daysRemaining} jour
            {access.daysRemaining > 1 ? 's' : ''} restant
            {access.daysRemaining > 1 ? 's' : ''}
          </p>
          {access.expiresAt && (
            <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
              Période de 30 jours valable jusqu&apos;au{' '}
              {new Date(access.expiresAt).toLocaleDateString('fr-FR', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })}
              .
            </p>
          )}
        </div>
      )}

      {!access?.hasAccess && profile?.role !== 'admin' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Code d&apos;accès
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Vous disposez d&apos;un code d&apos;accès client ou testeur ?
                Saisissez-le pour activer votre accès.
              </p>
            </div>
            <TesterCodeButton
              mode="authenticated"
              onRedeemedAuthenticated={refreshMe}
            />
          </div>
        </div>
      )}

      {/* Personal Data Export (CSV) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Exporter mes données de suivi (CSV)
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Téléchargez votre historique des repas et vos mesures de la main au
              format CSV (encodage UTF-8 compatible Excel, Google Sheets et
              LibreOffice) pour votre analyse personnelle.
            </p>
          </div>
          {exportSummary && (
            <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {exportSummary.mealsCount} repas ·{' '}
              {exportSummary.handMeasurementsCount} mesure
              {exportSummary.handMeasurementsCount > 1 ? 's' : ''} de la main
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exportingScope !== null}
            onClick={() => handleExportCsv('all')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>
              {exportingScope === 'all'
                ? 'Génération…'
                : 'Tout exporter (CSV)'}
            </span>
          </button>

          <button
            type="button"
            disabled={exportingScope !== null}
            onClick={() => handleExportCsv('meals')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <span>
              {exportingScope === 'meals'
                ? 'Génération…'
                : 'Historique des repas'}
            </span>
          </button>

          <button
            type="button"
            disabled={exportingScope !== null}
            onClick={() => handleExportCsv('hand')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <span>
              {exportingScope === 'hand'
                ? 'Génération…'
                : 'Mesures de la main'}
            </span>
          </button>
        </div>

        {exportNotice && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{exportNotice}</p>
        )}
        {exportError && (
          <p className="text-xs text-red-700 dark:text-red-400">{exportError}</p>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Session active
          </p>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            {profile?.email}
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Déconnexion</span>
        </button>
      </section>
    </div>
  );
};
