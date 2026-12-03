import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedSupabaseAdmin: SupabaseClient | null = null;

function stripWrappingQuotes(value: string): string {
  return value.trim().replace(/^['"]|['"]$/g, '').trim();
}

export function normalizeSupabaseUrl(raw: string): string {
  const cleaned = stripWrappingQuotes(raw);
  if (!cleaned || !/^https?:\/\//i.test(cleaned)) return '';
  try {
    return new URL(cleaned).origin;
  } catch {
    return '';
  }
}

function getSupabaseUrlFromEnv(): string {
  return (
    normalizeSupabaseUrl(process.env.VITE_SUPABASE_URL || '') ||
    normalizeSupabaseUrl(process.env.SUPABASE_URL || '')
  );
}

function getSupabaseServiceRoleKeyFromEnv(): string {
  return stripWrappingQuotes(process.env.SUPABASE_SERVICE_ROLE_KEY || '');
}

export function isSupabaseConfigured(): boolean {
  const url = getSupabaseUrlFromEnv();
  const serviceKey = getSupabaseServiceRoleKeyFromEnv();
  return Boolean(url && serviceKey);
}

export function getSupabaseAdmin(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase n’est pas configuré. Définissez VITE_SUPABASE_URL (ou SUPABASE_URL) et SUPABASE_SERVICE_ROLE_KEY.'
    );
  }
  if (!cachedSupabaseAdmin) {
    cachedSupabaseAdmin = createClient(
      getSupabaseUrlFromEnv(),
      getSupabaseServiceRoleKeyFromEnv(),
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }
  return cachedSupabaseAdmin;
}
