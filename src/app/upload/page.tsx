import type { Metadata } from "next"
import { ComingSoon } from "@/components/coming-soon"

export const metadata: Metadata = { title: "업로드" }

export default function UploadPage() {
  return <ComingSoon title="곡 업로드" description="곧 열려요. 내 자작곡을 올리고 최신곡 차트에 바로 올라가 보세요." />
}
