/**
 * 프록시가 심은 클라이언트 IP.
 * `x-forwarded-for` 앞칸은 요청자가 넣을 수 있어서 쓰지 않아요.
 * Vercel이 넣는 `x-vercel-forwarded-for` · `x-real-ip`만 믿어요.
 */
export function clientIp(request: Request): string {
  const vercel = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
  if (vercel) return vercel
  const real = request.headers.get("x-real-ip")?.trim()
  if (real) return real
  return "unknown"
}
