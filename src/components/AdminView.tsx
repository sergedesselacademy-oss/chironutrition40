import React, { useEffect, useState } from 'react';
import { RefreshCw, Shield, Users } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface AdminUserRow {
  id: number;
  email: string;
  role: 'user' | 'admin';
  firstName: string | null;
  lastName: string | null;
  weightKg: number | null;
  personalGoal: string | null;
  profileCompleted: boolean;
  accessSource: string;
  accessStatus: string;
  accessExpiresAt: string | null;
}

interface AdminTesterCodeRow {
  id: number;
  code: string;
  isUsed: boolean;
  status: 'disponible' | 'actif' | 'expire';
  redeemedByEmail: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
}

export const AdminView: React.FC = () => {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [codes, setCodes] = useState<AdminTesterCodeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAdmin = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{
        users: AdminUserRow[];
        testerCodes: AdminTesterCodeRow[];
      }>('/api/admin/overview');
      setUsers(data.users);
      setCodes(data.testerCodes);
    } catch (err: any) {
      setError(err.message || 'Impossible de charger l’espace administrateur.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const toggleRole = async (u: AdminUserRow) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await apiFetch(`/api/admin/users/${u.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      await loadAdmin();
    } catch (err: any) {
      setError(err.message || 'Erreur modification rôle.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex items-center gap-3 text-sm text-slate-600 dark:text-slate-400">
        <RefreshCw className="h-4 w-4 animate-spin text-emerald-700 dark:text-emerald-400" />
        <span>Chargement de l’espace administrateur…</span>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Espace Administrateur
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Gestion des membres, rôles et codes d&apos;accès côté serveur.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAdmin}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Actualiser</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Overview KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Membres inscrits</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100">
            {users.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Accès testeurs / admin actifs</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {users.filter((u) => u.accessStatus === 'active').length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Codes testeurs utilisés</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-slate-100">
            {codes.filter((c) => c.isUsed).length} / {codes.length}
          </p>
        </div>
      </div>

      {/* Tester Codes Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Suivi des {codes.length} codes d’accès testeurs (30 jours · usage unique)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 font-medium">Code serveur</th>
                <th className="py-2.5 font-medium">Statut</th>
                <th className="py-2.5 font-medium">Attribué à</th>
                <th className="py-2.5 font-medium">Activation</th>
                <th className="py-2.5 font-medium">Expiration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {codes.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-3 font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {c.code}
                  </td>
                  <td className="py-3 text-xs font-semibold">
                    <span
                      className={
                        c.status === 'disponible'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : c.status === 'actif'
                          ? 'text-sky-700 dark:text-sky-400'
                          : 'text-red-700 dark:text-red-400'
                      }
                    >
                      {c.status === 'disponible'
                        ? 'Disponible'
                        : c.status === 'actif'
                        ? 'Actif (30j)'
                        : 'Expiré · retiré des pages'}
                    </span>
                  </td>
                  <td className="py-3 text-xs text-slate-700 dark:text-slate-300">
                    {c.redeemedByEmail || '—'}
                  </td>
                  <td className="py-3 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                    {c.activatedAt
                      ? new Date(c.activatedAt).toLocaleDateString('fr-FR')
                      : '—'}
                  </td>
                  <td className="py-3 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                    {c.expiresAt
                      ? new Date(c.expiresAt).toLocaleDateString('fr-FR')
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Users Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-slate-700 dark:text-slate-300" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Utilisateurs et droits d’accès
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 font-medium">Membre</th>
                <th className="py-2.5 font-medium">Profil</th>
                <th className="py-2.5 font-medium">Accès</th>
                <th className="py-2.5 font-medium">Rôle</th>
                <th className="py-2.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-3">
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {u.firstName || u.lastName
                        ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim()
                        : 'Profil en attente'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
                  </td>
                  <td className="py-3 text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                    {u.profileCompleted
                      ? `${u.weightKg} kg · ${u.personalGoal}`
                      : 'Incomplet'}
                  </td>
                  <td className="py-3 text-xs">
                    <span
                      className={`font-semibold ${
                        u.accessStatus === 'active'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {u.accessSource === 'admin'
                        ? 'Admin'
                        : u.accessSource === 'client'
                        ? 'Client actif'
                        : u.accessSource === 'tester_code'
                        ? 'Testeur actif'
                        : 'Sans accès'}
                    </span>
                  </td>
                  <td className="py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                    {u.role === 'admin' ? 'Administrateur' : 'Utilisateur'}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleRole(u)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      {u.role === 'admin' ? 'Passer utilisateur' : 'Promouvoir admin'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
