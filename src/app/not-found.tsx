import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      <p className="text-5xl font-extrabold text-primary">404</p>
      <h1 className="text-2xl font-bold">페이지를 찾을 수 없어요</h1>
      <p className="text-sm text-muted-foreground">주소가 잘못됐거나 사라진 페이지예요.</p>
      <Link href="/" className={buttonVariants({ className: "mt-3" })}>
        차트로 가기
      </Link>
    </div>
  )
}
