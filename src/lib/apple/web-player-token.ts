import "server-only"

import {
  isWithinCooldown,
  WEB_PLAYER_REFRESH_COOLDOWN_MS,
  WEB_PLAYER_SCRAPE_FAILURE_BACKOFF_MS,
  usableCachedWebPlayerToken,
  createSharedRefresh,
} from "./amp-retry-policy"

/**
 * Apple Music 웹 플레이어(music.apple.com)가 쓰는 개발자 토큰(AMPWebPlay).
 * 공식 MusicKit 키로 /v1/me 보관함이 500일 때, Cider·Soundestop처럼
 * amp-api + 이 토큰으로 보관함 읽기를 우회해요.
 * 토큰은 웹 플레이어 JS에 공개돼 있고, 서버에서만 스크랩·캐시해요 (클라이언트에 안 내려요).
 */

const WEB_PLAYER_URL = "https://music.apple.com/kr/browse"
const WEB_PLAYER_ISSUER = "AMPWebPlay"
/** 만료 하루 전에 새로 받아요 */
const REFRESH_MARGIN_MS = 24 * 60 * 60 * 1000
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

type Cached = { token: string; expiresAt: number }

let memory: Cached | null = null
const sharedRefresh = createSharedRefresh()
let lastForcedRefreshAt: number | null = null
let lastScrapeFailureAt: number | null = null

function readPayload(token: string): { iss?: string; exp?: number } | null {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString("utf8")) as {
      iss?: string
      exp?: number
    }
  } catch {
    return null
  }
}

function isFresh(entry: Cached | null): entry is Cached {
  return !!entry && entry.expiresAt - Date.now() > REFRESH_MARGIN_MS
}

async function scrapeWebPlayerToken(): Promise<Cached> {
  const html = await fetch(WEB_PLAYER_URL, { headers: { "user-agent": USER_AGENT } }).then(async (res) => {
    if (!res.ok) throw new Error(`music.apple.com ${res.status}`)
    return res.text()
  })
  const bundles = [...html.matchAll(/src="(\/assets\/index[~-][^"]+\.js)"/g)].map((m) => m[1]!)
  // legacy 번들은 나중에 봐요
  bundles.sort((a, b) => Number(a.includes("legacy")) - Number(b.includes("legacy")))
  if (bundles.length === 0) throw new Error("웹 플레이어 JS 번들을 찾지 못했어요")

  for (const bundle of bundles) {
    const source = await fetch(new URL(bundle, WEB_PLAYER_URL), {
      headers: { "user-agent": USER_AGENT },
    }).then(async (res) => {
      if (!res.ok) throw new Error(`bundle ${res.status}`)
      return res.text()
    })
    for (const match of source.matchAll(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g)) {
      const token = match[0]!
      const payload = readPayload(token)
      if (payload?.iss === WEB_PLAYER_ISSUER && payload.exp) {
        return { token, expiresAt: payload.exp * 1000 }
      }
    }
  }
  throw new Error("웹 플레이어 번들에서 AMPWebPlay 토큰을 찾지 못했어요")
}

/** 서버 전용. 브라우저에는 절대 노출하지 마세요 */
export async function getWebPlayerDeveloperToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && isFresh(memory)) return memory.token
  const now = Date.now()
  if (sharedRefresh.active) {
    if (forceRefresh) lastForcedRefreshAt = now
    return sharedRefresh.run(scrapeAndStore, cachedTokenIfUsable)
  }
  if (isWithinCooldown(now, lastScrapeFailureAt, WEB_PLAYER_SCRAPE_FAILURE_BACKOFF_MS)) {
    const fallback = usableCachedWebPlayerToken(memory, now)
    if (fallback) return fallback
    throw new Error("웹 플레이어 토큰 스크랩이 잠시 제한돼요")
  }
  if (forceRefresh && isWithinCooldown(now, lastForcedRefreshAt, WEB_PLAYER_REFRESH_COOLDOWN_MS) && memory) {
    return memory.token
  }
  if (forceRefresh) lastForcedRefreshAt = now

  // The fallback is applied inside the shared request so callers waiting on it get the same token.
  return sharedRefresh.run(scrapeAndStore, cachedTokenIfUsable)
}

async function scrapeAndStore(): Promise<string> {
  try {
    const fresh = await scrapeWebPlayerToken()
    memory = fresh
    lastScrapeFailureAt = null
    return fresh.token
  } catch (error) {
    lastScrapeFailureAt = Date.now()
    throw error
  }
}

function cachedTokenIfUsable(): string | null {
  return usableCachedWebPlayerToken(memory, Date.now())
}
