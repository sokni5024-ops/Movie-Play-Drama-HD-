import { createClient, SupabaseClient } from '@supabase/supabase-js';

function normalizeSupabaseUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return trimmed;
    if (/\/(rest|auth|storage|realtime|functions)\/v\d+/i.test(parsed.pathname)) {
      return parsed.origin;
    }
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

const buildSupabaseUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined);
const buildSupabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

function isValidSupabaseConfig(url: string, anonKey: string): boolean {
  return Boolean(
    url && anonKey && url.startsWith('https://') && !url.includes('YOUR-PROJECT-REF')
  );
}

let activeUrl = isValidSupabaseConfig(buildSupabaseUrl, buildSupabaseAnonKey)
  ? buildSupabaseUrl
  : '';
let activeAnonKey = isValidSupabaseConfig(buildSupabaseUrl, buildSupabaseAnonKey)
  ? buildSupabaseAnonKey
  : '';

let client: SupabaseClient | null =
  activeUrl && activeAnonKey
    ? createClient(activeUrl, activeAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

export const isSupabaseConfigured = Boolean(client);
export const supabase: SupabaseClient | null = client;

export function getSupabaseClient(): SupabaseClient | null {
  return client;
}

export function isSupabaseReady(): boolean {
  return Boolean(client);
}

export function initRuntimeSupabase(url?: string, anonKey?: string): SupabaseClient | null {
  const cleanUrl = normalizeSupabaseUrl(url);
  const cleanKey = (anonKey || '').trim();
  if (!isValidSupabaseConfig(cleanUrl, cleanKey)) return client;
  if (client && activeUrl === cleanUrl && activeAnonKey === cleanKey) {
    return client;
  }
  activeUrl = cleanUrl;
  activeAnonKey = cleanKey;
  client = createClient(cleanUrl, cleanKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}

export async function signInWithSupabaseEmail(email: string, password: string) {
  if (!client) {
    return { error: 'Supabase credentials are not configured.' };
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  return { user: data.user, session: data.session };
}

export async function signUpWithSupabaseEmail(name: string, email: string, password: string) {
  if (!client) {
    return { error: 'Supabase credentials are not configured.' };
  }
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: name,
      },
    },
  });
  if (error) return { error: error.message };
  return { user: data.user, session: data.session };
}

export async function signInWithSupabaseGoogle() {
  if (!client || !activeUrl || !activeAnonKey) {
    return {
      error:
        'Google OAuth requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY with Google Provider enabled in Supabase Dashboard.',
    };
  }

  // Pre-flight check against /auth/v1/settings WITH the Supabase apikey header so we never
  // redirect the user away to a raw JSON error page if Google Provider is disabled.
  try {
    const settingsRes = await fetch(`${activeUrl}/auth/v1/settings`, {
      headers: {
        apikey: activeAnonKey,
        Accept: 'application/json',
      },
    });
    if (settingsRes.ok) {
      const settings = (await settingsRes.json()) as {
        external?: Record<string, boolean>;
      };
      if (settings?.external && settings.external.google === false) {
        return {
          error:
            'Google Sign-In is not turned ON in your Supabase Dashboard yet. Open Supabase → Authentication → Providers → Google, enable Google with your Google Client ID & Secret, then save. (Email & Password Sign-In works right now.)',
        };
      }
    }
  } catch {
    // Proceed to standard signInWithOAuth if CORS/network blocks settings preflight
  }

  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });
  if (error) return { error: error.message };
  if (data?.url && typeof window !== 'undefined') {
    try {
      if (window.top && window.top !== window.self) {
        window.top.location.href = data.url;
      } else {
        window.location.assign(data.url);
      }
    } catch {
      window.location.assign(data.url);
    }
  }
  return { url: data?.url };
}

export async function signOutSupabase() {
  if (!client) return;
  await client.auth.signOut();
}
