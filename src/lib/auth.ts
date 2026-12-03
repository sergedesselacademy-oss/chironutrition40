/**
 * Authentification et validation des accès clients (Systeme.io) & testeurs.
 *
 * NOTE SÉCURITÉ & ÉVOLUTIVITÉ :
 * La validation côté front-end est pratique pour démarrer rapidement, mais pour
 * bloquer strictement le partage de codes ou lier automatiquement chaque achat
 * Systeme.io (e-mail + code unique), il faudra connecter un backend / base de
 * données via un webhook Systeme.io.
 */

import {
  AUTHORIZED_CLIENT_ENTRIES,
  CLIENT_ACCESS_CODES,
  TESTER_CODES,
} from '../config/accessCodes';

export const SESSION_STORAGE_KEY = 'chironutrition_auth_session_v1';

export type AuthAccessType = 'client' | 'tester_code' | 'admin';

export interface StoredAuthSession {
  authenticated: boolean;
  email: string;
  accessType: AuthAccessType;
  loggedInAt: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(rawEmail: string): string {
  return String(rawEmail || '').trim().toLowerCase();
}

export function normalizeAccessCode(rawCode: string): string {
  return String(rawCode || '').trim().toUpperCase();
}

export function isValidEmailFormat(rawEmail: string): boolean {
  const email = normalizeEmail(rawEmail);
  return Boolean(email && email.length <= 160 && EMAIL_REGEX.test(email));
}

export function isProtectedTesterCode(rawCode: string): boolean {
  const code = normalizeAccessCode(rawCode);
  return (TESTER_CODES as readonly string[]).some(
    (testerCode) => testerCode.toUpperCase() === code
  );
}

export function isAuthorizedClientAccess(
  rawEmail: string,
  rawCode: string
): boolean {
  const email = normalizeEmail(rawEmail);
  const code = normalizeAccessCode(rawCode);
  if (!code) return false;

  const matchesGeneralClientCode = CLIENT_ACCESS_CODES.some(
    (clientCode) => normalizeAccessCode(clientCode) === code
  );
  if (matchesGeneralClientCode) {
    return true;
  }

  return AUTHORIZED_CLIENT_ENTRIES.some((entry) => {
    const entryEmail = normalizeEmail(entry.email);
    if (entryEmail !== email) return false;
    if (!entry.accessCode) return true;
    return normalizeAccessCode(entry.accessCode) === code;
  });
}

export type ClientAccessValidationResult =
  | {
      ok: true;
      normalizedEmail: string;
      normalizedCode: string;
      accessType: 'client' | 'tester_code';
    }
  | {
      ok: false;
      message: string;
    };

export function validateClientOrTesterAccess(
  rawEmail: string,
  rawCode: string
): ClientAccessValidationResult {
  const normalizedEmail = normalizeEmail(rawEmail);
  const normalizedCode = normalizeAccessCode(rawCode);

  if (!isValidEmailFormat(normalizedEmail)) {
    return {
      ok: false,
      message: 'Adresse e-mail invalide. Veuillez vérifier votre saisie.',
    };
  }

  if (!normalizedCode) {
    return {
      ok: false,
      message: 'Veuillez saisir votre code d’accès.',
    };
  }

  if (isProtectedTesterCode(normalizedCode)) {
    return {
      ok: true,
      normalizedEmail,
      normalizedCode,
      accessType: 'tester_code',
    };
  }

  if (isAuthorizedClientAccess(normalizedEmail, normalizedCode)) {
    return {
      ok: true,
      normalizedEmail,
      normalizedCode,
      accessType: 'client',
    };
  }

  return {
    ok: false,
    message:
      'Code d’accès incorrect. Vérifiez le code fourni après votre commande ou votre code testeur.',
  };
}

export function saveAuthSession(session: StoredAuthSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadAuthSession(): StoredAuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
    if (
      !parsed.authenticated ||
      !parsed.email ||
      !isValidEmailFormat(parsed.email)
    ) {
      return null;
    }
    return {
      authenticated: true,
      email: normalizeEmail(parsed.email),
      accessType:
        parsed.accessType === 'admin' || parsed.accessType === 'tester_code'
          ? parsed.accessType
          : 'client',
      loggedInAt: parsed.loggedInAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
