import "server-only"

import { createPrivateKey, sign } from "node:crypto"

/**
 * Apple Music API 개발자 토큰 (ES256 JWT).
 * Apple Developer > Certificates, IDs & Profiles > Keys 에서 MusicKit 키를 만들면
 * 팀 ID, 키 ID, .p8 파일이 나와요. 셋 다 .env.local 에만 넣어요 (.env.example 참고).
 */
const TEAM_ID = process.env.APPLE_TEAM_ID ?? ""
const KEY_ID = process.env.APPLE_KEY_ID ?? ""
const PRIVATE_KEY = process.env.APPLE_PRIVATE_KEY ?? ""

export const isAppleMusicConfigured = TEAM_ID !== "" && KEY_ID !== "" && PRIVATE_KEY !== ""

/**
 * Apple이 허용하는 최대는 6개월. 브라우저에 오래 남는 토큰을 줄이려고 6시간으로 두고,
 * 30분 남으면 새로 만들어요. (/api/apple-music/token 남용·유출 피해 완화)
 */
const LIFETIME_SEC = 60 * 60 * 6
const RENEW_BEFORE_SEC = 60 * 30

export type DeveloperTokenInfo = {
  token: string
  /** 만료 시각 (Unix 초) */
  exp: number
}

let cached: DeveloperTokenInfo | null = null

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url")
}

/**
 * .p8 내용을 PEM으로 맞춰요. .env 파일에는 줄바꿈을 \n 으로 적거나,
 * BEGIN/END 줄 없이 가운데 글자만 적어도 돼요.
 */
function toPem(raw: string): string {
  const text = raw.replace(/\\n/g, "\n").trim()
  if (text.includes("BEGIN")) return text
  const body = text.replace(/\s+/g, "").match(/.{1,64}/g)?.join("\n") ?? ""
  return `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----`
}

/** 키가 없으면 null (Apple Developer 가입 전) */
export function getDeveloperToken(nowMs: number): string | null {
  return getDeveloperTokenInfo(nowMs)?.token ?? null
}

/** 토큰과 만료 시각. 브라우저가 만료 전에 새 토큰을 받으려고 만료 시각도 같이 줘요 */
export function getDeveloperTokenInfo(nowMs: number): DeveloperTokenInfo | null {
  if (!isAppleMusicConfigured) return null
  const now = Math.floor(nowMs / 1000)
  if (cached && cached.exp - now > RENEW_BEFORE_SEC) return cached

  const exp = now + LIFETIME_SEC
  const header = base64url(JSON.stringify({ alg: "ES256", kid: KEY_ID }))
  const payload = base64url(JSON.stringify({ iss: TEAM_ID, iat: now, exp }))
  const data = `${header}.${payload}`
  const signature = sign("sha256", Buffer.from(data), {
    key: createPrivateKey(toPem(PRIVATE_KEY)),
    // JWT는 DER이 아니라 r||s 64바이트 형식이어야 해요
    dsaEncoding: "ieee-p1363",
  })
  const token = `${data}.${base64url(signature)}`
  cached = { token, exp }
  return cached
}
