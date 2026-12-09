import { LandingPage, landingMetadata } from "@/components/landing/landing-page"

export const metadata = landingMetadata("ko")

/** sonnely.app/ko: 소개 페이지 한국어 */
export default function WelcomeKoPage() {
  return <LandingPage lang="ko" />
}
