import React, { useEffect, useRef, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  isValidEmailFormat,
  normalizeAccessCode,
  normalizeEmail,
} from '../lib/auth';

interface TesterCodeButtonProps {
  mode: 'landing' | 'authenticated';
  onActivateBeforeLogin?: (payload: {
    email: string;
    accessCode: string;
  }) => Promise<void> | void;
  onRedeemedAuthenticated?: () => Promise<void> | void;
  fullWidth?: boolean;
  variant?: 'primary' | 'secondary';
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  focusTrigger?: number;
}

export const TesterCodeButton: React.FC<TesterCodeButtonProps> = ({
  mode,
  onActivateBeforeLogin,
  onRedeemedAuthenticated,
  fullWidth = false,
  variant = 'secondary',
  open: controlledOpen,
  onOpenChange,
  focusTrigger = 0,
}) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isOpen = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen && focusTrigger > 0) {
      const timer = setTimeout(() => {
        if (mode === 'landing') {
          emailInputRef.current?.focus();
        } else {
          codeInputRef.current?.focus();
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isOpen, focusTrigger, mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = normalizeEmail(email);
    const normalizedCode = normalizeAccessCode(code);

    setError(null);
    setFeedback(null);

    if (mode === 'landing') {
      if (!isValidEmailFormat(normalizedEmail)) {
        setError('Adresse e-mail invalide. Veuillez vérifier votre saisie.');
        emailInputRef.current?.focus();
        return;
      }
      if (!normalizedCode) {
        setError('Veuillez saisir votre code d’accès.');
        codeInputRef.current?.focus();
        return;
      }
    } else if (!normalizedCode) {
      setError('Veuillez saisir votre code d’accès.');
      return;
    }

    setBusy(true);

    try {
      if (mode === 'landing') {
        await onActivateBeforeLogin?.({
          email: normalizedEmail,
          accessCode: normalizedCode,
        });
      } else {
        const res = await apiFetch<{ message: string }>(
          '/api/access/redeem-code',
          {
            method: 'POST',
            body: JSON.stringify({ code: normalizedCode }),
          }
        );
        setFeedback(res.message);
        setCode('');
        await onRedeemedAuthenticated?.();
      }
    } catch (err: any) {
      setError(
        err?.message ||
          'Code d’accès incorrect. Vérifiez le code fourni après votre commande ou votre code testeur.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (!isOpen) {
    const buttonClasses =
      variant === 'primary'
        ? 'inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 px-6 py-3 text-sm font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0'
        : 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0';

    const iconClasses =
      variant === 'primary'
        ? 'h-4 w-4 text-emerald-400 dark:text-emerald-700'
        : 'h-4 w-4 text-emerald-700 dark:text-emerald-400';

    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${buttonClasses} ${fullWidth ? 'w-full' : ''}`}
      >
        <KeyRound className={iconClasses} />
        <span>Intégrer un code d&apos;accès</span>
      </button>
    );
  }

  if (mode === 'landing') {
    return (
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Accès membre &amp; activation
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Renseignez votre adresse e-mail et votre code d&apos;accès pour
            entrer dans l&apos;application.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <div>
            <label
              htmlFor="login-email-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Adresse e-mail
            </label>
            <input
              id="login-email-input"
              ref={emailInputRef}
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              autoComplete="email"
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="login-access-code-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Code d&apos;accès
            </label>
            <input
              id="login-access-code-input"
              ref={codeInputRef}
              type="text"
              required
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (error) setError(null);
              }}
              aria-label="Code d'accès"
              autoComplete="off"
              spellCheck={false}
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono-tabular text-sm uppercase tracking-wider text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Vérification…' : "Accéder à l'application"}
            </button>
          </div>
        </form>

        {feedback && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {feedback}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
          >
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 w-full max-w-md">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <input
          ref={codeInputRef}
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          aria-label="Code d'accès"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 font-mono-tabular text-sm uppercase tracking-wider text-slate-900 dark:text-slate-100 focus:border-slate-500 dark:focus:border-slate-400 focus:outline-none"
        />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={busy || !code.trim()}
            className="min-h-[42px] rounded-xl bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {busy ? 'Activation…' : 'Valider'}
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setError(null);
              setFeedback(null);
            }}
            className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            Annuler
          </button>
        </div>
      </form>
      {feedback && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
          {feedback}
        </p>
      )}
      {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}
    </div>
  );
};
