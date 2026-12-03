import { createClient, SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | null = null;

function normalizeSupabaseUrl(raw: string): string {
  const cleaned = raw.trim().replace(/^['"]|['"]$/g, '').trim();
  if (!cleaned || !/^https?:\/\//i.test(cleaned)) return '';
  try {
    return new URL(cleaned).origin;
  } catch {
    return '';
  }
}

export function isSupabaseBrowserConfigured(): boolean {
  const url = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL || '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
  return Boolean(url && anonKey);
}

export function getSupabaseBrowser(): SupabaseClient | null {
  if (!isSupabaseBrowserConfigured()) return null;
  if (!browserClient) {
    const url = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL || '');
    const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '')
      .trim()
      .replace(/^['"]|['"]$/g, '');
    browserClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return browserClient;
}
