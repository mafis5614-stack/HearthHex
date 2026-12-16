import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// true kalau kedua variabel env terisi
export const envReady = Boolean(supabaseUrl && supabaseKey)

// Kalau env kosong, supabase bernilai null (bukan crash saat dibuka)
export const supabase = envReady
  ? createClient(supabaseUrl, supabaseKey)
  : null