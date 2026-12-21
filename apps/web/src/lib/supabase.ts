import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// Only public configuration belongs in this module. Missing configuration keeps
// the public page usable without initiating network requests.
export const supabase = url && key && !key.startsWith('YOUR_')
  ? createClient<Database>(url, key, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null
