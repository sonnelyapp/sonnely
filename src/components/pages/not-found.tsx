"use client"

import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { useT } from "@/lib/i18n/locale"

export function NotFoundBody() {
  const t = useT().errors
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      <p className="text-5xl font-extrabold text-primary">404</p>
      <h1 className="text-2xl font-bold">{t.notFoundTitle}</h1>
      <p className="text-sm text-muted-foreground">{t.notFoundNote}</p>
      <Link href="/" className={buttonVariants({ className: "mt-3" })}>
        {t.goHome}
      </Link>
    </div>
  )
}
