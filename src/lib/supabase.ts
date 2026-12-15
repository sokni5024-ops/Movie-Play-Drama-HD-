import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('https://') &&
    !supabaseUrl.includes('YOUR-PROJECT-REF')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function signInWithSupabaseEmail(email: string, password: string) {
  if (!supabase) {
    return { error: 'Supabase credentials are not configured.' };
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  return { user: data.user, session: data.session };
}

export async function signUpWithSupabaseEmail(name: string, email: string, password: string) {
  if (!supabase) {
    return { error: 'Supabase credentials are not configured.' };
  }
  const { data, error } = await supabase.auth.signUp({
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
  if (!supabase) {
    return {
      error:
        'Google OAuth requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY with Google Provider enabled in Supabase Dashboard.',
    };
  }
  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });
  if (error) return { error: error.message };
  return { url: data.url };
}

export async function signOutSupabase() {
  if (!supabase) return;
  await supabase.auth.signOut();
}
