/** 소개·다운로드 페이지와 약관 틀 (sonnely.app): 플레이어 없이. 위·아래 안내는 각 화면이 말에 맞게 그려요 */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <div className="flex min-h-dvh flex-col break-keep">{children}</div>
}
