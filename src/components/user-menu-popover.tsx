"use client"

/**
 * 브라우저 기본 팝오버(popover)로 여닫는 메뉴. 바깥을 누르거나 Esc를 누르면 닫혀요.
 * 메뉴 안의 링크를 누르면 페이지가 바뀌어도 메뉴가 남지 않게 직접 닫아요.
 */
export function UserMenuPopover({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div
      id={id}
      popover="auto"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) e.currentTarget.hidePopover()
      }}
      className="fixed inset-auto top-14 right-[max(1rem,calc((100vw-72rem)/2+1rem))] md:right-[max(1rem,calc((100vw-15rem-72rem)/2+1rem))] m-0 w-56 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-2xl"
    >
      {children}
    </div>
  )
}
