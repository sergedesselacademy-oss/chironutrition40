import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { ApiError, apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import {
  clearAuthSession,
  isValidEmailFormat,
  loadAuthSession,
  normalizeAccessCode,
  normalizeEmail,
  saveAuthSession,
  validateClientOrTesterAccess,
} from '../lib/auth';
import type {
  AccessSummary,
  DailyTargets,
  SuggestionItem,
  UserProfile,
} from '../types';

interface MeResponse {
  user: UserProfile;
  access: AccessSummary;
  targets: DailyTargets | null;
  proteinSnacks: SuggestionItem[];
}

interface AuthLoginResponse extends MeResponse {
  token: string;
  codeMessage?: string | null;
}

interface BootstrapStatus {
  adminClaimed: boolean;
  adminPasscodeConfigured: boolean;
  supabaseReady?: boolean;
}

interface AuthContextValue {
  authenticated: boolean;
  profile: UserProfile | null;
  access: AccessSummary | null;
  targets: DailyTargets | null;
  proteinSnacks: SuggestionItem[];
  loading: boolean;
  authError: string | null;
  testerCodeNotice: string | null;
  bootstrapStatus: BootstrapStatus | null;
  clearTesterCodeNotice: () => void;
  loginWithAccessCode: (params: {
    email: string;
    accessCode: string;
    password?: string;
  }) => Promise<void>;
  claimInitialAdmin: (params: { email: string; password: string }) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function buildLocalFallbackSession(
  email: string,
  accessType: 'client' | 'tester_code'
): MeResponse {
  const nowIso = new Date().toISOString();
  const expiresAt =
    accessType === 'tester_code'
      ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      : null;

  return {
    user: {
      id: 1,
      uid: `local_${email}`,
      email,
      role: 'user',
      firstName: null,
      lastName: null,
      age: 35,
      heightCm: 175,
      weightKg: 75,
      waistCm: 84,
      activityLevel: 'moderate',
      sportFrequency: '3-4',
      personalGoal: 'maintenance',
      dietaryHalal: false,
      dietaryKosher: false,
      dietaryVegan: false,
      intoleranceLactose: false,
      intoleranceGluten: false,
      lipidsRatio: 1.2,
      profileCompleted: true,
    },
    access: {
      hasAccess: true,
      source: accessType,
      status: 'active',
      expiresAt,
      cancelAtPeriodEnd: accessType === 'tester_code',
      daysRemaining: accessType === 'tester_code' ? 30 : 999,
      subscriptionId: null,
    },
    targets: null,
    proteinSnacks: [],
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [access, setAccess] = useState<AccessSummary | null>(null);
  const [targets, setTargets] = useState<DailyTargets | null>(null);
  const [proteinSnacks, setProteinSnacks] = useState<SuggestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [testerCodeNotice, setTesterCodeNotice] = useState<string | null>(null);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(
    null
  );

  const clearTesterCodeNotice = useCallback(() => {
    setTesterCodeNotice(null);
  }, []);

  const fetchBootstrapStatus = useCallback(async () => {
    try {
      const status = await apiFetch<BootstrapStatus>('/api/auth/bootstrap-status');
      setBootstrapStatus(status);
      return status;
    } catch {
      return null;
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const savedSession = loadAuthSession();
    if (!getAuthToken() && !savedSession) {
      setProfile(null);
      setAccess(null);
      setTargets(null);
      setProteinSnacks([]);
      return;
    }

    try {
      const data = await apiFetch<MeResponse>('/api/me');
      setProfile(data.user);
      setAccess(data.access);
      setTargets(data.targets);
      setProteinSnacks(data.proteinSnacks || []);
      setAuthError(null);
      saveAuthSession({
        authenticated: true,
        email: normalizeEmail(data.user.email),
        accessType:
          data.access.source === 'admin'
            ? 'admin'
            : data.access.source === 'tester_code'
            ? 'tester_code'
            : 'client',
        loggedInAt: savedSession?.loggedInAt || new Date().toISOString(),
      });
    } catch (err: any) {
      const isServerUnavailable = !(err instanceof ApiError) || err.status >= 500;
      if (isServerUnavailable && savedSession) {
        const localFallback = buildLocalFallbackSession(
          savedSession.email,
          savedSession.accessType === 'tester_code' ? 'tester_code' : 'client'
        );
        setProfile(localFallback.user);
        setAccess(localFallback.access);
        setTargets(localFallback.targets);
        setProteinSnacks([]);
        return;
      }

      setAuthToken(null);
      clearAuthSession();
      setProfile(null);
      setAccess(null);
      setTargets(null);
      setProteinSnacks([]);
      if (getAuthToken()) {
        setAuthError(err.message || 'Session expirée.');
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const status = await fetchBootstrapStatus();
      const savedSession = loadAuthSession();

      if (getAuthToken() || savedSession) {
        if (status?.supabaseReady === false && savedSession && !getAuthToken()) {
          const localFallback = buildLocalFallbackSession(
            savedSession.email,
            savedSession.accessType === 'tester_code' ? 'tester_code' : 'client'
          );
          if (active) {
            setProfile(localFallback.user);
            setAccess(localFallback.access);
            setTargets(localFallback.targets);
            setProteinSnacks([]);
          }
        } else {
          await refreshMe();
        }
      }

      if (active) {
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchBootstrapStatus, refreshMe]);

  const loginWithAccessCode = async (params: {
    email: string;
    accessCode: string;
    password?: string;
  }) => {
    setAuthError(null);

    const normalizedEmail = normalizeEmail(params.email);
    const normalizedCode = normalizeAccessCode(params.accessCode);
    const password = (params.password || '').trim();

    if (!isValidEmailFormat(normalizedEmail)) {
      throw new Error('Adresse e-mail invalide. Veuillez vérifier votre saisie.');
    }

    if (!normalizedCode && !password) {
      throw new Error('Veuillez saisir votre code d’accès.');
    }

    const localValidation = validateClientOrTesterAccess(
      normalizedEmail,
      normalizedCode
    );

    try {
      const res = await apiFetch<AuthLoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: normalizedEmail,
          accessCode: normalizedCode,
          ...(password ? { password } : {}),
        }),
      });

      setAuthToken(res.token);
      setProfile(res.user);
      setAccess(res.access);
      setTargets(res.targets);
      setProteinSnacks(res.proteinSnacks || []);
      saveAuthSession({
        authenticated: true,
        email: normalizeEmail(res.user.email),
        accessType:
          res.access.source === 'admin'
            ? 'admin'
            : res.access.source === 'tester_code'
            ? 'tester_code'
            : 'client',
        loggedInAt: new Date().toISOString(),
      });

      if (res.codeMessage) {
        setTesterCodeNotice(res.codeMessage);
      }
    } catch (err: any) {
      const isServerUnavailable = !(err instanceof ApiError) || err.status >= 500;
      if (isServerUnavailable && localValidation.ok) {
        const localFallback = buildLocalFallbackSession(
          localValidation.normalizedEmail,
          localValidation.accessType
        );
        setProfile(localFallback.user);
        setAccess(localFallback.access);
        setTargets(localFallback.targets);
        setProteinSnacks([]);
        saveAuthSession({
          authenticated: true,
          email: localValidation.normalizedEmail,
          accessType: localValidation.accessType,
          loggedInAt: new Date().toISOString(),
        });
        setTesterCodeNotice(
          localValidation.accessType === 'tester_code'
            ? 'Accès testeur activé sur ce navigateur.'
            : 'Accès client activé sur ce navigateur.'
        );
        return;
      }

      if (!localValidation.ok && err instanceof ApiError && err.status === 404) {
        throw new Error(localValidation.message);
      }
      throw err;
    }
  };

  const claimInitialAdmin = async (params: {
    email: string;
    password: string;
  }) => {
    setAuthError(null);
    const res = await apiFetch<AuthLoginResponse>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify({
        email: normalizeEmail(params.email),
        password: params.password,
      }),
    });
    setAuthToken(res.token);
    setProfile(res.user);
    setAccess(res.access);
    setTargets(res.targets);
    setProteinSnacks(res.proteinSnacks || []);
    saveAuthSession({
      authenticated: true,
      email: normalizeEmail(res.user.email),
      accessType: 'admin',
      loggedInAt: new Date().toISOString(),
    });
    setBootstrapStatus({
      adminClaimed: true,
      adminPasscodeConfigured: false,
      supabaseReady: true,
    });
    setTesterCodeNotice('Compte administrateur initial activé.');
  };

  const logout = () => {
    setAuthToken(null);
    clearAuthSession();
    setProfile(null);
    setAccess(null);
    setTargets(null);
    setProteinSnacks([]);
    setTesterCodeNotice(null);
    setAuthError(null);
    apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    fetchBootstrapStatus();
  };

  return (
    <AuthContext.Provider
      value={{
        authenticated: Boolean(profile),
        profile,
        access,
        targets,
        proteinSnacks,
        loading,
        authError,
        testerCodeNotice,
        bootstrapStatus,
        clearTesterCodeNotice,
        loginWithAccessCode,
        claimInitialAdmin,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
