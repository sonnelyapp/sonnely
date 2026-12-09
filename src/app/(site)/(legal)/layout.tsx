import { SiteFooter, SiteHeader } from "@/components/landing/site-chrome"

/** 이용약관·개인정보처리방침: 한국어로만 있어요 */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader lang="ko" />
      <main className="flex-1">{children}</main>
      <SiteFooter lang="ko" />
    </>
  )
}
