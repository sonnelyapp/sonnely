"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"

/** 카드 크기: normal = 넓은 화면에서 6장, large = 추천처럼 큰 카드 5장 */
const ITEM_WIDTH = {
  normal:
    "[&>*]:w-[42%] sm:[&>*]:w-[28%] lg:[&>*]:w-[calc((100%-4*1.25rem)/5)] xl:[&>*]:w-[calc((100%-5*1.25rem)/6)]",
  large:
    "[&>*]:w-[62%] sm:[&>*]:w-[38%] lg:[&>*]:w-[calc((100%-3*1.25rem)/4)] xl:[&>*]:w-[calc((100%-4*1.25rem)/5)] lg:[&>[data-wide]]:w-[calc((100%-3*1.25rem)/2+1.25rem)] xl:[&>[data-wide]]:w-[calc((100%-4*1.25rem)*0.4+1.25rem)]",
  round:
    "[&>*]:w-[30%] sm:[&>*]:w-[20%] lg:[&>*]:w-[calc((100%-6*1.5rem)/7)] xl:[&>*]:w-[calc((100%-7*1.5rem)/8)]",
}

/**
 * 제목 + 옆으로 넘기는 카드 한 줄.
 * 컴퓨터 화면에서는 제목 오른쪽 ‹ › 버튼으로 한 화면씩 넘기고, 휴대폰은 손가락으로 밀어요.
 */
export function ShelfSection({
  title,
  href,
  size = "normal",
  className,
  children,
}: {
  title: string
  /** 있으면 제목 옆에 "모두 보기" */
  href?: string
  size?: keyof typeof ITEM_WIDTH
  className?: string
  children: React.ReactNode
}) {
  const t = useT().collection
  const rowRef = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ start: true, end: true })

  const update = useCallback(() => {
    const row = rowRef.current
    if (!row) return
    setEdge({
      start: row.scrollLeft <= 4,
      end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 4,
    })
  }, [])

  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const observer = new ResizeObserver(update)
    observer.observe(row)
    row.addEventListener("scroll", update, { passive: true })
    return () => {
      observer.disconnect()
      row.removeEventListener("scroll", update)
    }
  }, [update])

  const page = (direction: 1 | -1) => {
    const row = rowRef.current
    if (!row) return
    row.scrollBy({ left: direction * row.clientWidth * 0.9, behavior: "smooth" })
  }

  return (
    <section className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-center gap-3">
        <h2 className="min-w-0 truncate text-[1.375rem] font-bold tracking-tight">{title}</h2>
        {href && (
          <Link href={href} className="shrink-0 text-sm font-semibold text-muted-foreground hover:text-foreground">
            {t.seeAll}
          </Link>
        )}
        <div className={cn("ml-auto hidden gap-2 md:flex", edge.start && edge.end && "md:hidden")}>
          <ArrowButton label={t.previous} disabled={edge.start} onClick={() => page(-1)}>
            <ChevronLeft className="size-4" />
          </ArrowButton>
          <ArrowButton label={t.next} disabled={edge.end} onClick={() => page(1)}>
            <ChevronRight className="size-4" />
          </ArrowButton>
        </div>
      </div>
      <div
        ref={rowRef}
        className={cn(
          "-mx-4 flex snap-x scroll-px-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:scroll-px-0 md:px-0 [&>*]:shrink-0 [&>*]:snap-start",
          size === "round" ? "gap-6" : "gap-4 lg:gap-5",
          ITEM_WIDTH[size]
        )}
      >
        {children}
      </div>
    </section>
  )
}

function ArrowButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full bg-muted text-foreground/80 transition-[background-color,color,scale] hover:bg-foreground/16 hover:text-foreground active:scale-90 disabled:opacity-35 disabled:hover:bg-muted"
    >
      {children}
    </button>
  )
}
