/**
 * 가사 찾기 (두 번째). 로그인한 사용자는 Apple 가사를 먼저 찾고(apple.ts), 없을 때 여기로 와요.
 * 누구나 쓸 수 있는 공개 가사 모음 LRCLIB(https://lrclib.net)에서 찾아요. 키가 필요 없어요.
 * 브라우저에서 바로 불러요 (LRCLIB이 다른 사이트의 요청을 허용해요).
 */

import { type Lyrics, parseLyrics } from "./format"

const API = "https://lrclib.net/api/search"

/** 길이가 이보다 많이 다르면 다른 녹음(라이브·리믹스 등)이라 가사 시간이 안 맞아요 */
const MAX_DURATION_DIFF_SEC = 3

type LyricsQuery = {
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

/** "곡 (feat. 누구)" · "곡 [Remastered]" · "곡 (Prod. 누구)" 같은 덧붙인 말을 떼요 */
function baseTitle(title: string): string {
  return title.replace(/\s*[([][^)\]]*(feat\.|ft\.|with |remaster|version|ver\.|prod\.)[^)\]]*[)\]]/gi, "").trim()
}

/** "코드 쿤스트 & 정국" → "코드 쿤스트". 가사 모음에는 첫 가수 이름으로만 올라간 곡이 많아요 */
function firstArtist(artist: string): string {
  return artist.split(/\s*(?:&|,|×|\bfeat\.|\bft\.|\bx\b|\bwith\b)\s*/i)[0]?.trim() ?? artist
}

/** 비교용: 대소문자·띄어쓰기·문장부호를 빼요 */
function squash(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")
}

/** LRCLIB은 요청이 몰리면 잠깐 거절해요(429). 알려준 시간만큼(최대 5초) 기다렸다가 두 번까지 다시 해요 */
const MAX_RETRIES = 2

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

async function search(params: Record<string, string>, signal?: AbortSignal): Promise<LrclibRecord[]> {
  for (let retry = 0; ; retry++) {
    const res = await fetch(`${API}?${new URLSearchParams(params)}`, { signal })
    if (res.ok) return (await res.json()) as LrclibRecord[]
    if (res.status !== 429 || retry >= MAX_RETRIES) throw new Error(`LRCLIB ${res.status}`)
    const after = Number(res.headers.get("retry-after"))
    await wait(Math.min(5, Number.isFinite(after) && after > 0 ? after : 1) * 1000, signal)
  }
}

/** 길이가 맞는 것 중에서 시간을 맞춘 가사 → 그냥 가사 → 길이가 가장 비슷한 순으로 골라요 */
function pick(records: LrclibRecord[], durationSec: number, titles?: string[]): LrclibRecord | null {
  // 자유 검색은 다른 곡이 섞여 나와서, 제목이 같은 것만 남겨요
  const wanted = titles?.map(squash).filter(Boolean)
  const scored = records
    .filter((r) => !wanted || wanted.includes(squash(baseTitle(r.trackName ?? ""))))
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
 * 이름을 바꿔 가며 찾아요. 없으면 null
 * 1. 한국어 제목·가수 → 2. 덧붙인 말 뗀 제목·첫 가수
 * 3. 영어 제목·가수 (ILLIT처럼 영어로만 올라간 곡이 많아요) → 4. 영어 덧붙인 말 뗀 제목·첫 가수
 * 5. 제목+가수 자유 검색 (영어, 한국어)
 * 영어 이름은 앞에서 못 찾았을 때만 물어봐요.
 */
export async function findLyrics(
  query: LyricsQuery,
  englishNames: () => Promise<{ title: string; artist: string } | null>,
  signal?: AbortSignal
): Promise<FoundLyrics | null> {
  const tried = new Set<string>()
  const attempt = async (params: Record<string, string>, titles?: string[]): Promise<FoundLyrics | null> => {
    const key = JSON.stringify(params).toLowerCase()
    if (Object.values(params).some((v) => !v) || tried.has(key)) return null
    tried.add(key)
    const hit = pick(await search(params, signal), query.durationSec, titles)
    if (!hit) return null
    if (hit.instrumental) return { lyrics: null, instrumental: true }
    const lyrics = parseLyrics(hit.syncedLyrics) ?? parseLyrics(hit.plainLyrics)
    return { lyrics: lyrics && { ...lyrics, source: "lrclib" }, instrumental: false }
  }
  const byName = (title: string, artist: string) => attempt({ track_name: title, artist_name: artist })
  const byText = (title: string, artist: string) =>
    attempt({ q: `${baseTitle(title)} ${firstArtist(artist)}` }, [baseTitle(title)])

  const ko = { title: query.title, artist: query.artist }
  const found =
    (await byName(ko.title, ko.artist)) ?? (await byName(baseTitle(ko.title), firstArtist(ko.artist)))
  if (found) return found

  const en = await englishNames().catch(() => null)
  return (
    (en && (await byName(en.title, en.artist))) ??
    (en && (await byName(baseTitle(en.title), firstArtist(en.artist)))) ??
    (en && (await byText(en.title, en.artist))) ??
    (await byText(ko.title, ko.artist))
  )
}
