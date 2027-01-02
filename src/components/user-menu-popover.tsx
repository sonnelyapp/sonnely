"use client"

import { cn } from "@/lib/utils"

/**
 * 브라우저 기본 팝오버(popover)로 여닫는 메뉴. 바깥을 누르거나 Esc를 누르면 닫혀요.
 * 메뉴 안의 링크를 누르면 페이지가 바뀌어도 메뉴가 남지 않게 직접 닫아요.
 */
export function UserMenuPopover({
  id,
  children,
  className,
}: {
  id: string
  children: React.ReactNode
  /** 기본은 헤더 오른쪽 아래. 다른 자리에 띄울 때 위치를 넘겨요 */
  className?: string
}) {
  return (
    <div
      id={id}
      popover="auto"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) e.currentTarget.hidePopover()
      }}
      className={cn(
        "fixed inset-auto m-0 w-56 rounded-2xl border bg-popover/80 backdrop-blur-2xl backdrop-saturate-150 p-1.5 text-popover-foreground shadow-2xl",
        className ?? "top-14 right-4"
      )}
    >
      {children}
    </div>
  )
}
