import type { Metadata } from "next"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { NOT_FOUND_TAB_TITLE, NOT_FOUND_TITLE } from "@/lib/site"

export const metadata: Metadata = { title: NOT_FOUND_TAB_TITLE }

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      <p className="text-5xl font-extrabold text-primary">404</p>
      <h1 className="text-2xl font-bold">{NOT_FOUND_TITLE}</h1>
      <p className="text-sm text-muted-foreground">주소가 잘못됐거나 사라진 페이지예요.</p>
      <Link href="/" className={buttonVariants({ className: "mt-3" })}>
        홈으로 가기
      </Link>
    </div>
  )
}
