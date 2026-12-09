"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { type ComponentProps, useRef } from "react"

/**
 * 앨범·플레이리스트·아티스트로 가는 링크.
 * 기본 Link는 화면에 보이면 페이지 뼈대만 미리 받아요. 이 링크는 마우스를 올리거나 손가락을 대는 순간
 * 그 앨범 내용(서버에 캐시된 Apple 데이터)까지 미리 받아서, 누르면 로딩 없이 바로 열려요.
 * 보이는 카드마다 다 받으면 서버 요청이 너무 많아서 '누를 것 같을 때'만 받아요.
 */
export function IntentLink({ href, onPointerEnter, onTouchStart, onFocus, ...props }: ComponentProps<typeof Link>) {
  const router = useRouter()
  const done = useRef(false)
  const target = typeof href === "string" ? href : null

  const warm = () => {
    if (done.current || !target) return
    done.current = true
    router.prefetch(target, { kind: "full" })
  }

  return (
    <Link
      href={href}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") warm()
        onPointerEnter?.(e)
      }}
      onTouchStart={(e) => {
        warm()
        onTouchStart?.(e)
      }}
      onFocus={(e) => {
        warm()
        onFocus?.(e)
      }}
      {...props}
    />
  )
}
