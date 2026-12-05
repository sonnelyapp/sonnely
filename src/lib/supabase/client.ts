import { createBrowserClient } from "@supabase/ssr"

import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "./config"

/** 브라우저용 Supabase 클라이언트. 설정되지 않았으면 null */
export function createClient() {
  if (!isSupabaseConfigured) return null
  return createBrowserClient(supabaseUrl, supabaseKey)
}
