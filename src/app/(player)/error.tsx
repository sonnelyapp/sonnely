"use client"

import { useEffect } from "react"
import Link from "next/link"

import { Button, buttonVariants } from "@/components/ui/button"
import { useT } from "@/lib/i18n/locale"

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT().errors
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">{t.problem}</h1>
      <p className="text-sm text-muted-foreground">{t.problemNote}</p>
      <div className="mt-3 flex gap-2">
        <Button onClick={() => retry()}>{t.retry}</Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          {t.goHome}
        </Link>
      </div>
    </div>
  )
}
