/**
 * First day (YYYY-MM-DD, local) that listening time may be recorded for real users.
 * The privacy policy promises 7 days' notice, so set this to at least 7 days after the release that announces it.
 * Null keeps recording off.
 */
export const LISTENING_RECORDS_FROM: string | null = null

/** Development on localhost records right away */
export function canRecordListening(today: string, hostname: string, from = LISTENING_RECORDS_FROM): boolean {
  if (hostname === "localhost") return true
  return from !== null && today >= from
}
