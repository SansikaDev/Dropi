import { createClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''

export const isSupabaseConfigured = Boolean(
  url &&
    anonKey &&
    !url.includes('YOUR_PROJECT') &&
    !url.includes('placeholder.supabase.co'),
)

if (!isSupabaseConfigured) {
  console.error(
    '[Dropi] Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Set them in Vercel → Settings → Environment Variables, then Redeploy.',
  )
}

export const supabase = createClient(
  isSupabaseConfigured ? url : 'https://unavailable.invalid',
  isSupabaseConfigured ? anonKey : 'missing-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)
