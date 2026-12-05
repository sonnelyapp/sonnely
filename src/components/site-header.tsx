import Link from "next/link"
import { Repeat2, Upload } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2" aria-label="Loop 홈">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Repeat2 className="size-4" strokeWidth={2.5} />
          </span>
          <span className="text-lg font-extrabold tracking-tight">loop</span>
        </Link>

        <nav className="flex items-center gap-2">
          <Link href="/upload" className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}>
            <Upload />
            업로드
          </Link>
          <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            로그인
          </Link>
        </nav>
      </div>
    </header>
  )
}
