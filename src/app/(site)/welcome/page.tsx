import { LandingPage, landingMetadata } from "@/components/landing/landing-page"

export const metadata = landingMetadata("en")

/** sonnely.app 첫 화면 (영어, 기본). 한국어는 /welcome/ko (운영 주소 sonnely.app/ko) */
export default function WelcomePage() {
  return <LandingPage lang="en" />
}
