/**
 * First day (YYYY-MM-DD, local) that listening time may be recorded for real users.
 * The privacy policy promises 7 days' notice, so this is at least 7 days after the release that announces it.
 */
export const LISTENING_RECORDS_FROM = "2027-01-05"

/** Development on localhost records right away */
export function canRecordListening(today: string, hostname: string, from = LISTENING_RECORDS_FROM): boolean {
  return hostname === "localhost" || today >= from
}
