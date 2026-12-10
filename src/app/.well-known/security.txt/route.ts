import { LEGAL } from "@/lib/legal"
import { LANDING_ORIGIN, SOURCE_URL } from "@/lib/site"

/**
 * RFC 9116 security.txt — 취약점 제보 안내.
 * https://sonnely.app/.well-known/security.txt
 */
export function GET() {
  const expires = new Date()
  expires.setUTCFullYear(expires.getUTCFullYear() + 1)

  const body = [
    `Contact: mailto:${LEGAL.contactEmail}`,
    `Expires: ${expires.toISOString()}`,
    `Preferred-Languages: ko, en`,
    `Canonical: ${LANDING_ORIGIN}/.well-known/security.txt`,
    `Policy: ${SOURCE_URL}/blob/main/SECURITY.md`,
    `Acknowledgments: ${SOURCE_URL}/security/advisories`,
    "",
  ].join("\n")

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  })
}
