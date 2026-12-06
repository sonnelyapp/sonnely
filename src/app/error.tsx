"use client"

import { useEffect } from "react"
import Link from "next/link"

import { Button, buttonVariants } from "@/components/ui/button"

/** 화면을 그리다 오류가 나면 보여줘요. 다시 시도하면 서버에서 새로 불러와요 */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">문제가 생겼어요</h1>
      <p className="text-sm text-muted-foreground">
        잠시 후 다시 시도해 주세요. 계속되면 새로고침해 보세요.
      </p>
      <div className="mt-3 flex gap-2">
        <Button onClick={() => retry()}>다시 시도</Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          차트로 가기
        </Link>
      </div>
    </div>
  )
}
