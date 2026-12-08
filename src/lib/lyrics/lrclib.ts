/**
 * 가사 찾기. Apple Music API는 외부 앱에 가사를 주지 않아서 (요청하면 400),
 * 누구나 쓸 수 있는 공개 가사 모음 LRCLIB(https://lrclib.net)에서 찾아요. 키가 필요 없어요.
 * 브라우저에서 바로 불러요 (LRCLIB이 다른 사이트의 요청을 허용해요).
 */

import { type Lyrics, parseLyrics } from "./format"

const API = "https://lrclib.net/api/search"

/** 길이가 이보다 많이 다르면 다른 녹음(라이브·리믹스 등)이라 가사 시간이 안 맞아요 */
const MAX_DURATION_DIFF_SEC = 3

export type LyricsQuery = {
  title: string
  artist: string
  durationSec: number
}

type LrclibRecord = {
  trackName: string | null
  artistName: string | null
  duration: number | null
  instrumental: boolean
  plainLyrics: string | null
  syncedLyrics: string | null
}

/** 찾은 가사. instrumental = 연주곡이라 가사가 없어요 */
export type FoundLyrics = { lyrics: Lyrics | null; instrumental: boolean }

/** "곡 (feat. 누구)" · "곡 [Remastered]" 같은 덧붙인 말을 떼요 */
function baseTitle(title: string): string {
  return title.replace(/\s*[([][^)\]]*(feat\.|ft\.|with |remaster|version|ver\.)[^)\]]*[)\]]/gi, "").trim()
}

async function search(title: string, artist: string, signal?: AbortSignal): Promise<LrclibRecord[]> {
  const params = new URLSearchParams({ track_name: title, artist_name: artist })
  const res = await fetch(`${API}?${params}`, { signal })
  if (!res.ok) throw new Error(`LRCLIB ${res.status}`)
  return (await res.json()) as LrclibRecord[]
}

/** 길이가 맞는 것 중에서 시간을 맞춘 가사 → 그냥 가사 → 길이가 가장 비슷한 순으로 골라요 */
function pick(records: LrclibRecord[], durationSec: number): LrclibRecord | null {
  const scored = records
    .map((r) => ({ r, diff: durationSec > 0 && r.duration ? Math.abs(r.duration - durationSec) : 0 }))
    .filter(({ r, diff }) => diff <= MAX_DURATION_DIFF_SEC && (r.instrumental || r.syncedLyrics || r.plainLyrics))
  scored.sort(
    (a, b) =>
      Number(!!b.r.syncedLyrics) - Number(!!a.r.syncedLyrics) ||
      Number(!!b.r.plainLyrics) - Number(!!a.r.plainLyrics) ||
      a.diff - b.diff
  )
  return scored[0]?.r ?? null
}

/**
 * 이름을 바꿔 가며 찾아요 (한국어 이름 → 덧붙인 말 뗀 제목 → 영어 이름).
 * 영어 이름은 앞에서 못 찾았을 때만 물어봐요. 없으면 null
 */
export async function findLyrics(
  query: LyricsQuery,
  englishNames: () => Promise<{ title: string; artist: string } | null>,
  signal?: AbortSignal
): Promise<FoundLyrics | null> {
  const tried = new Set<string>()
  const attempt = async (title: string, artist: string): Promise<FoundLyrics | null> => {
    const key = `${title}\u0000${artist}`.toLowerCase()
    if (!title || !artist || tried.has(key)) return null
    tried.add(key)
    const hit = pick(await search(title, artist, signal), query.durationSec)
    if (!hit) return null
    if (hit.instrumental) return { lyrics: null, instrumental: true }
    return { lyrics: parseLyrics(hit.syncedLyrics) ?? parseLyrics(hit.plainLyrics), instrumental: false }
  }

  const found =
    (await attempt(query.title, query.artist)) ?? (await attempt(baseTitle(query.title), query.artist))
  if (found) return found

  const en = await englishNames().catch(() => null)
  if (!en) return null
  return (await attempt(en.title, en.artist)) ?? (await attempt(baseTitle(en.title), en.artist))
}
