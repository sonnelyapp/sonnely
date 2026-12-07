"use server"

import { isGenreId } from "@/lib/genres"
import {
  AUDIO_MAX_BYTES,
  AUDIO_TYPES,
  COVER_EXTENSIONS,
  COVER_MAX_BYTES,
  COVER_TYPES,
  type CoverType,
} from "@/lib/media"
import { createUploadUrl, getObjectInfo, isR2Configured } from "@/lib/r2"
import { createClient } from "@/lib/supabase/server"

/** 하루(24시간)에 올릴 수 있는 곡 수. 최신곡 차트 도배 방지 */
const DAILY_UPLOAD_LIMIT = 5

type Fail = { ok: false; error: string }

function isCoverType(value: unknown): value is CoverType {
  return COVER_TYPES.includes(value as CoverType)
}

function audioKey(userId: string, trackId: string) {
  return `audio/${userId}/${trackId}.mp3`
}

function coverKey(userId: string, trackId: string, type: CoverType) {
  return `covers/${userId}/${trackId}.${COVER_EXTENSIONS[type]}`
}

/** 로그인 확인 + 하루 업로드 제한 확인 */
async function authorize(): Promise<
  | { ok: true; userId: string; supabase: NonNullable<Awaited<ReturnType<typeof createClient>>> }
  | Fail
> {
  if (!isR2Configured) return { ok: false, error: "아직 음원 저장소가 연결되지 않았어요." }
  const supabase = await createClient()
  if (!supabase) return { ok: false, error: "아직 로그인 서버가 연결되지 않았어요." }

  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return { ok: false, error: "로그인이 필요해요." }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_artist")
    .eq("id", userId)
    .maybeSingle()
  if (!profile?.is_artist) {
    return { ok: false, error: "곡은 아티스트로 등록한 뒤에 올릴 수 있어요. 설정에서 아티스트 등록을 해 주세요." }
  }

  const since = new Date(Date.now() - 24 * 3_600_000).toISOString()
  const { count } = await supabase
    .from("tracks")
    .select("id", { count: "exact", head: true })
    .eq("artist_id", userId)
    .gte("created_at", since)
  if ((count ?? 0) >= DAILY_UPLOAD_LIMIT) {
    return {
      ok: false,
      error: `곡은 하루에 ${DAILY_UPLOAD_LIMIT}곡까지 올릴 수 있어요. 내일 다시 올려주세요.`,
    }
  }

  return { ok: true, userId, supabase }
}

export type PrepareUploadResult =
  | Fail
  | {
      ok: true
      trackId: string
      audioUploadUrl: string
      coverUploadUrl?: string
    }

/** 1단계: 업로드 허가 주소 받기 */
export async function prepareUpload(input: {
  audioType: string
  audioSize: number
  coverType?: string
  coverSize?: number
}): Promise<PrepareUploadResult> {
  if (!AUDIO_TYPES.includes(input.audioType as (typeof AUDIO_TYPES)[number])) {
    return { ok: false, error: "MP3 파일만 올릴 수 있어요." }
  }
  if (!(input.audioSize > 0 && input.audioSize <= AUDIO_MAX_BYTES)) {
    return { ok: false, error: "음원 파일은 20MB까지 올릴 수 있어요." }
  }
  if (input.coverType !== undefined) {
    if (!isCoverType(input.coverType)) {
      return { ok: false, error: "커버는 JPG, PNG, WEBP 이미지만 올릴 수 있어요." }
    }
    if (!(input.coverSize && input.coverSize > 0 && input.coverSize <= COVER_MAX_BYTES)) {
      return { ok: false, error: "커버 이미지는 2MB까지 올릴 수 있어요." }
    }
  }

  const auth = await authorize()
  if (!auth.ok) return auth

  const trackId = crypto.randomUUID()
  const audioUploadUrl = await createUploadUrl(audioKey(auth.userId, trackId), "audio/mpeg")
  const coverUploadUrl = isCoverType(input.coverType)
    ? await createUploadUrl(coverKey(auth.userId, trackId, input.coverType), input.coverType)
    : undefined

  return { ok: true, trackId, audioUploadUrl, coverUploadUrl }
}

export type PublishTrackResult = Fail | { ok: true; trackId: string }

/** 2단계: 파일이 올라간 걸 확인하고 곡을 공개해요 */
export async function publishTrack(input: {
  trackId: string
  title: string
  description: string
  genre: string
  durationSec: number
  waveform: number[]
  coverType?: string
}): Promise<PublishTrackResult> {
  const title = input.title.trim()
  const description = input.description.trim()
  const durationSec = Math.round(input.durationSec)

  if (!/^[0-9a-f-]{36}$/i.test(input.trackId)) return { ok: false, error: "잘못된 요청이에요." }
  if (title.length < 1 || title.length > 80) {
    return { ok: false, error: "곡 제목은 1~80자로 입력해 주세요." }
  }
  if (description.length > 1000) return { ok: false, error: "소개는 1000자까지 쓸 수 있어요." }
  if (!isGenreId(input.genre)) return { ok: false, error: "장르를 골라주세요." }
  if (!(durationSec >= 1 && durationSec <= 1200)) {
    return { ok: false, error: "곡 길이는 20분 이하여야 해요." }
  }

  const auth = await authorize()
  if (!auth.ok) return auth

  // 경로는 브라우저가 보낸 값을 믿지 않고 서버에서 다시 만들어요 (남의 파일을 가리키지 못하게)
  const audio = audioKey(auth.userId, input.trackId)
  const audioInfo = await getObjectInfo(audio)
  if (!audioInfo) return { ok: false, error: "음원 파일이 아직 올라가지 않았어요. 다시 시도해 주세요." }
  if (audioInfo.size > AUDIO_MAX_BYTES || audioInfo.contentType !== "audio/mpeg") {
    return { ok: false, error: "음원 파일 형식이나 크기가 맞지 않아요." }
  }

  let cover: string | null = null
  if (input.coverType !== undefined) {
    if (!isCoverType(input.coverType)) return { ok: false, error: "커버 이미지 형식이 맞지 않아요." }
    cover = coverKey(auth.userId, input.trackId, input.coverType)
    const coverInfo = await getObjectInfo(cover)
    if (!coverInfo || coverInfo.size > COVER_MAX_BYTES) {
      return { ok: false, error: "커버 이미지가 올라가지 않았거나 너무 커요." }
    }
  }

  // 파형은 0~1 사이 숫자 최대 200개만 저장
  const waveform = input.waveform
    .slice(0, 200)
    .map((v) => (Number.isFinite(v) ? Math.min(Math.max(v, 0), 1) : 0))
    .map((v) => Math.round(v * 1000) / 1000)

  const { error } = await auth.supabase.from("tracks").insert({
    id: input.trackId,
    artist_id: auth.userId,
    title,
    description: description || null,
    genre: input.genre,
    duration_sec: durationSec,
    audio_key: audio,
    cover_key: cover,
    waveform: waveform.length > 0 ? waveform : null,
  })
  if (error) {
    console.error("[upload] publishTrack", error.message)
    return { ok: false, error: "곡을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." }
  }

  return { ok: true, trackId: input.trackId }
}
