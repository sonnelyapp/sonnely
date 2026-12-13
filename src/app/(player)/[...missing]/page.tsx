import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { NOT_FOUND_TAB_TITLE } from "@/lib/site"

export const metadata: Metadata = { title: NOT_FOUND_TAB_TITLE }

// 늘 404라서 빠른 이동 검사를 하지 않아요 (검사하면 개발 화면에 경고가 떠요)
export const instant = false

/** 없는 주소도 플레이어 틀(왼쪽 메뉴·재생 막대) 안에서 404 화면을 보여 줘요 */
export default function Missing() {
  notFound()
}
