import "server-only"

type Bucket = { tokens: number; updated: number }

const buckets = new Map<string, Bucket>()

/** 오래된 버킷이 쌓이지 않게 가끔 비워요 */
const MAX_BUCKETS = 5_000

/**
 * 프로세스 메모리 토큰 버킷. Vercel 인스턴스마다 따로라 완벽하진 않지만
 * 같은 인스턴스로 몰리는 봇 긁기를 줄여 줘요.
 */
export function takeToken(
  key: string,
  { capacity, refillPerSec }: { capacity: number; refillPerSec: number }
): boolean {
  const now = Date.now() / 1000
  let bucket = buckets.get(key)
  if (!bucket) {
    if (buckets.size >= MAX_BUCKETS) {
      const oldest = buckets.keys().next().value
      if (oldest !== undefined) buckets.delete(oldest)
    }
    bucket = { tokens: capacity, updated: now }
    buckets.set(key, bucket)
  }
  const elapsed = Math.max(0, now - bucket.updated)
  bucket.tokens = Math.min(capacity, bucket.tokens + elapsed * refillPerSec)
  bucket.updated = now
  if (bucket.tokens < 1) return false
  bucket.tokens -= 1
  return true
}

/** 프록시 뒤 클라이언트 IP. 없으면 unknown */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim()
    if (first) return first
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown"
}

export function rateLimitResponse(): Response {
  return Response.json({ error: "요청이 너무 많아요. 잠시 후 다시 해 주세요." }, { status: 429 })
}
