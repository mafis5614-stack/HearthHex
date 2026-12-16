import { createClient } from '@supabase/supabase-js'

const cleanEnv = (val) =>
  typeof val === 'string' ? val.trim().replace(/^["']|["']$/g, '') : ''

const supabaseUrl = cleanEnv(import.meta.env.VITE_SUPABASE_URL)
const supabaseKey = cleanEnv(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)

let isValidUrl = false
try {
  if (supabaseUrl) {
    const parsed = new URL(supabaseUrl)
    isValidUrl = parsed.protocol === 'https:' || parsed.protocol === 'http:'
  }
} catch {
  isValidUrl = false
}

export const envReady = Boolean(isValidUrl && supabaseKey)

export const supabase = envReady
  ? createClient(supabaseUrl, supabaseKey)
  : null
