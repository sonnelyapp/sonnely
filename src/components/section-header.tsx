import Link from "next/link"
import { ChevronRight } from "lucide-react"

/** 홈 등에서 쓰는 구역 제목. 설명은 제목 옆에 작게, 전체보기 링크는 오른쪽 끝에 붙어요 */
export function SectionHeader({
  title,
  description,
  href,
}: {
  title: string
  description?: string
  /** 있으면 오른쪽에 "모두 보기" 링크 */
  href?: string
}) {
  return (
    <div className="flex items-baseline gap-3">
      <h2 className="shrink-0 text-xl font-bold tracking-tight">{title}</h2>
      {description && <p className="min-w-0 truncate text-sm text-muted-foreground">{description}</p>}
      {href && (
        <Link
          href={href}
          className="ml-auto flex shrink-0 items-center self-center text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          모두 보기
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  )
}
