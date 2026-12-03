import { Request, Response, NextFunction } from 'express';
import { getSupabaseAdmin, isSupabaseConfigured } from '../db/supabase.ts';
import {
  AccessSummary,
  getOrCreateSupabaseAuthUser,
  getUserAccessSummary,
  getUserById,
  PublicUser,
} from '../db/users.ts';
import { verifySessionToken } from '../server/session.ts';

export interface AuthRequest extends Request {
  dbUser?: PublicUser;
  access?: AccessSummary;
}

export const SESSION_COOKIE_NAME = 'chironutrition_session';

function parseCookieValue(
  cookieHeader: string | undefined,
  name: string
): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const k = part.slice(0, eqIdx).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return part.slice(eqIdx + 1).trim();
      }
    }
  }
  return null;
}

function isOriginTrustedForCookieMutation(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'CHIRONUTRITION') {
    return true;
  }
  const originHeader = req.headers.origin;
  const hostHeader = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim();
  if (originHeader && hostHeader) {
    try {
      return new URL(originHeader).host === hostHeader;
    } catch {
      return false;
    }
  }
  return false;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let usedCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice('Bearer '.length).trim();
  } else {
    token = parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
    usedCookie = Boolean(token);
  }

  if (!token) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }

  if (
    usedCookie &&
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase()) &&
    !isOriginTrustedForCookieMutation(req)
  ) {
    return res.status(403).json({ error: 'Requête non autorisée (CSRF).' });
  }

  try {
    let dbUser: PublicUser | null = null;
    const verified = verifySessionToken(token);
    if (verified) {
      dbUser = await getUserById(verified.userId);
    } else if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().auth.getUser(token);
      if (!error && data?.user?.id) {
        dbUser = await getOrCreateSupabaseAuthUser(
          data.user.id,
          data.user.email ?? ''
        );
      }
    }

    if (!dbUser) {
      return res.status(401).json({ error: 'Session invalide ou expirée.' });
    }

    req.dbUser = dbUser;
    req.access = await getUserAccessSummary(dbUser.id, dbUser.role);
    next();
  } catch (error) {
    console.error('Error verifying session token:', error);
    return res.status(401).json({ error: 'Session invalide ou expirée.' });
  }
};

export const requireActiveAccess = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.dbUser || !req.access) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }
  if (!req.access.hasAccess) {
    return res.status(403).json({
      error:
        'Accès requis : veuillez saisir un code d’accès client ou testeur valide.',
      code: 'ACCESS_REQUIRED',
    });
  }
  next();
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.dbUser || req.dbUser.role !== 'admin') {
    return res.status(403).json({
      error: 'Accès réservé aux administrateurs.',
    });
  }
  next();
};
