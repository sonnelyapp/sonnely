"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { useT } from "@/lib/i18n/locale"

/** 홈 등에서 쓰는 구역 제목. 설명은 제목 옆에 작게, 전체보기 링크는 오른쪽 끝에 붙어요 */
export function SectionHeader({
  title,
  description,
  href,
}: {
  title: string
  description?: string
  href?: string
}) {
  const seeAll = useT().collection.seeAll
  return (
    <div className="flex items-baseline gap-3">
      <h2 className="shrink-0 text-[1.375rem] font-bold tracking-tight">{title}</h2>
      {description && <p className="min-w-0 truncate text-sm text-muted-foreground">{description}</p>}
      {href && (
        <Link
          href={href}
          className="ml-auto flex shrink-0 items-center self-center text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          {seeAll}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  )
}
