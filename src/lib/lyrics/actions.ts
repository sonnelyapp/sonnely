"use server"

import { createClient } from "@/lib/supabase/server"
import {
  LYRICS_MAX_CHARS,
  LYRICS_MAX_LINES,
  type Lyrics,
  parseLyrics,
  serializeLyrics,
} from "./format"

/** 가사 SQL을 아직 실행하지 않아 tracks.lyrics 칸이 없을 때 */
function isMissingColumn(message: string) {
  return /lyrics/.test(message) && /column|schema/i.test(message)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 재생 화면에서 곡 가사를 불러와요. 가사가 없거나 못 불러오면 null */
export async function loadLyrics(trackId: string): Promise<Lyrics | null> {
  if (!UUID.test(trackId)) return null
  const supabase = await createClient()
  if (!supabase) return null
  const { data, error } = await supabase.from("tracks").select("lyrics").eq("id", trackId).maybeSingle()
  if (error) {
    // 가사 칸을 아직 DB에 만들지 않았을 때도 여기로 와요. 재생 화면은 가사 없이 보여요
    if (!isMissingColumn(error.message)) console.error("[lyrics] loadLyrics", error.message)
    return null
  }
  return parseLyrics(data?.lyrics as string | null | undefined)
}

/** 곡 관리: 가사 저장. 빈 글이면 가사를 지워요 */
export async function saveLyrics(
  trackId: string,
  raw: string
): Promise<{ ok: true; synced: boolean } | { ok: false; error: string }> {
  if (!UUID.test(trackId)) return { ok: false, error: "잘못된 요청이에요." }
  const parsed = parseLyrics(raw)
  const text = parsed ? serializeLyrics(parsed.lines) : null
  if (text && text.length > LYRICS_MAX_CHARS) {
    return { ok: false, error: `가사는 ${LYRICS_MAX_CHARS.toLocaleString("ko-KR")}자까지 넣을 수 있어요.` }
  }
  if (parsed && parsed.lines.length > LYRICS_MAX_LINES) {
    return { ok: false, error: `가사는 ${LYRICS_MAX_LINES}줄까지 넣을 수 있어요.` }
  }

  const supabase = await createClient()
  if (!supabase) return { ok: false, error: "아직 로그인 서버가 연결되지 않았어요." }
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { ok: false, error: "로그인이 필요해요." }

  const { data, error } = await supabase
    .from("tracks")
    .update({ lyrics: text })
    .eq("id", trackId)
    .eq("artist_id", userId)
    .select("id")
  if (error) {
    console.error("[lyrics] saveLyrics", error.message)
    return {
      ok: false,
      error: isMissingColumn(error.message)
        ? "가사 저장 칸이 아직 DB에 없어요. 운영자가 가사 SQL을 실행해야 해요."
        : "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
    }
  }
  if (!data || data.length === 0) return { ok: false, error: "내가 올린 곡만 고칠 수 있어요." }
  return { ok: true, synced: parsed?.synced ?? false }
}
