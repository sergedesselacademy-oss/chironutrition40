import {
  AUTHORIZED_CLIENT_ENTRIES,
  CLIENT_ACCESS_CODES,
} from '../config/accessCodes.ts';
import { repo } from '../db/repository.ts';
import { safeStringEquals } from './session.ts';

const ENV_CLIENT_ACCESS_CODE = (process.env.CLIENT_ACCESS_CODE || '')
  .trim()
  .toUpperCase();

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const CLIENT_ACCESS_END_DATE = '2099-12-31T23:59:59.000Z';

export function isClientMasterCode(
  normalizedCode: string,
  normalizedEmail = ''
): boolean {
  if (
    ENV_CLIENT_ACCESS_CODE &&
    safeStringEquals(normalizedCode, ENV_CLIENT_ACCESS_CODE)
  ) {
    return true;
  }
  if (
    CLIENT_ACCESS_CODES.some((code) =>
      safeStringEquals(normalizedCode, code.trim().toUpperCase())
    )
  ) {
    return true;
  }
  if (normalizedEmail) {
    return AUTHORIZED_CLIENT_ENTRIES.some((entry) => {
      if (entry.email.trim().toLowerCase() !== normalizedEmail) return false;
      if (!entry.accessCode) return true;
      return safeStringEquals(
        normalizedCode,
        entry.accessCode.trim().toUpperCase()
      );
    });
  }
  return false;
}

export function isConfiguredAdminPasscode(rawCode: string): boolean {
  const configured = (process.env.ADMIN_PASSCODE || '').trim();
  if (!configured) return false;
  return safeStringEquals(rawCode.trim(), configured);
}

export async function ensureTesterCodesSeeded() {
  await repo.ensureTesterCodesSeeded();
}

export async function syncExpiredTesterCodes() {
  await repo.markExpiredTesterSubscriptions(new Date().toISOString());
}

export interface PublicTesterCodeStatus {
  code: string;
  available: boolean;
  status: 'available' | 'active';
  activatedAt: string | null;
  expiresAt: string | null;
  daysRemaining: number | null;
}

export async function getPublicTesterCodes(): Promise<PublicTesterCodeStatus[]> {
  await ensureTesterCodesSeeded();
  await syncExpiredTesterCodes();

  const rows = await repo.listTesterCodes();
  const nowMs = Date.now();
  const dayMs = 1000 * 60 * 60 * 24;

  return rows
    .filter(
      (row) =>
        !row.isUsed ||
        Boolean(row.expiresAt && new Date(row.expiresAt).getTime() > nowMs)
    )
    .map((row) => {
      if (!row.isUsed) {
        return {
          code: row.code,
          available: true,
          status: 'available' as const,
          activatedAt: null,
          expiresAt: null,
          daysRemaining: 30,
        };
      }

      const expiresMs = new Date(row.expiresAt!).getTime();
      const daysRemaining = Math.max(1, Math.ceil((expiresMs - nowMs) / dayMs));
      return {
        code: row.code,
        available: false,
        status: 'active' as const,
        activatedAt: row.activatedAt ?? null,
        expiresAt: row.expiresAt ?? null,
        daysRemaining,
      };
    });
}

export async function redeemTesterCode(
  userId: number,
  rawCode: string,
  userEmail = ''
) {
  await ensureTesterCodesSeeded();
  await syncExpiredTesterCodes();

  const normalized = (rawCode || '').trim().toUpperCase();
  if (!normalized || normalized.length > 64) {
    return { ok: false as const, status: 400, message: 'Format de code invalide.' };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();

  if (isClientMasterCode(normalized, userEmail.trim().toLowerCase())) {
    const subs = await repo.listSubscriptionsByUser(userId);
    const existingClientSub = subs.find(
      (s) =>
        s.source === 'client' &&
        s.status === 'active' &&
        new Date(s.currentPeriodEnd).getTime() > nowMs
    );

    if (existingClientSub) {
      return {
        ok: true as const,
        alreadyActive: true,
        expiresAt: null as string | null,
        message: 'Votre accès client intégral est déjà actif.',
      };
    }

    await repo.createSubscription({
      userId,
      source: 'client',
      status: 'active',
      testerCodeId: null,
      currentPeriodStart: nowIso,
      currentPeriodEnd: CLIENT_ACCESS_END_DATE,
      cancelAtPeriodEnd: false,
    });

    return {
      ok: true as const,
      alreadyActive: false,
      expiresAt: null as string | null,
      message: 'Accès client intégral activé sur votre compte.',
    };
  }

  const codeRow = await repo.findTesterCodeByCode(normalized);
  if (!codeRow) {
    return {
      ok: false as const,
      status: 404,
      message: 'Code d’accès invalide ou expiré.',
    };
  }

  if (codeRow.isUsed) {
    if (codeRow.redeemedByUserId === userId) {
      const stillValid = Boolean(
        codeRow.expiresAt && new Date(codeRow.expiresAt).getTime() > nowMs
      );
      if (stillValid) {
        return {
          ok: true as const,
          alreadyActive: true,
          expiresAt: codeRow.expiresAt,
          message: 'Votre accès testeur est déjà actif pour 30 jours.',
        };
      }
      return {
        ok: false as const,
        status: 409,
        message: 'Ce code testeur a expiré après sa période de 30 jours.',
      };
    }
    return {
      ok: false as const,
      status: 409,
      message: 'Ce code d’accès testeur a déjà été activé par un autre compte.',
    };
  }

  const userSubs = await repo.listSubscriptionsByUser(userId);
  const hasValidSub = userSubs.some(
    (s) =>
      s.source === 'tester_code' &&
      s.status === 'active' &&
      new Date(s.currentPeriodEnd).getTime() > nowMs
  );

  if (hasValidSub) {
    return {
      ok: false as const,
      status: 409,
      message: 'Vous disposez déjà d’un accès testeur actif sur votre compte.',
    };
  }

  const expiresIso = new Date(nowMs + THIRTY_DAYS_MS).toISOString();
  const claimed = await repo.claimTesterCodeIfUnused(
    codeRow.id,
    userId,
    nowIso,
    expiresIso
  );

  if (!claimed) {
    return {
      ok: false as const,
      status: 409,
      message: 'Ce code d’accès testeur vient juste d’être utilisé.',
    };
  }

  await repo.createSubscription({
    userId,
    source: 'tester_code',
    status: 'active',
    testerCodeId: claimed.id,
    currentPeriodStart: nowIso,
    currentPeriodEnd: expiresIso,
    cancelAtPeriodEnd: true,
  });

  return {
    ok: true as const,
    alreadyActive: false,
    expiresAt: expiresIso,
    message: 'Accès intégral testeur activé pour 30 jours.',
  };
}

export async function getTesterCodesForAdmin() {
  await ensureTesterCodesSeeded();
  await syncExpiredTesterCodes();

  const [rows, allUsers] = await Promise.all([
    repo.listTesterCodes(),
    repo.listAllUsers(),
  ]);
  const nowMs = Date.now();

  return rows.map((row) => {
    const redeemer = row.redeemedByUserId
      ? allUsers.find((u) => u.id === row.redeemedByUserId)
      : null;
    const isExpired = Boolean(
      row.expiresAt && new Date(row.expiresAt).getTime() <= nowMs
    );
    return {
      id: row.id,
      code: row.code,
      isUsed: row.isUsed,
      status: !row.isUsed
        ? 'disponible'
        : isExpired
        ? 'expire'
        : 'actif',
      redeemedByEmail: redeemer?.email ?? null,
      activatedAt: row.activatedAt ?? null,
      expiresAt: row.expiresAt ?? null,
    };
  });
}
