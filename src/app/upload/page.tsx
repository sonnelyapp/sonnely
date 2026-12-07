import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { BadgeCheck } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { UploadForm } from "@/components/upload/upload-form"
import { isR2Configured } from "@/lib/r2"
import { getCurrentUser } from "@/lib/supabase/server"

export const metadata: Metadata = { title: "곡 올리기" }

export default function UploadPage({ searchParams }: PageProps<"/upload">) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight">곡 올리기</h1>
        <p className="text-muted-foreground">
          올리는 즉시 최신곡 차트에 올라가요. 반응이 좋으면 급상승, 랭크까지 올라갈 수 있어요.
        </p>
      </div>
      <Suspense fallback={<div className="h-[600px] animate-pulse rounded-xl bg-muted/40" />}>
        {searchParams.then(({ welcome }) => (
          <UploadGate welcome={welcome === "1"} />
        ))}
      </Suspense>
    </div>
  )
}

async function UploadGate({ welcome }: { welcome: boolean }) {
  if (!isR2Configured) {
    return (
      <Notice>음원 저장소(Cloudflare R2)를 연결하면 곡을 올릴 수 있어요. docs/setup-r2.md를 참고해 주세요.</Notice>
    )
  }

  const user = await getCurrentUser()
  if (!user) {
    return (
      <Notice>
        곡을 올리려면 로그인이 필요해요.
        <Link
          href="/login?next=/upload"
          className={buttonVariants({ className: "mt-4" })}
        >
          로그인하기
        </Link>
      </Notice>
    )
  }

  if (!user.isArtist) {
    return (
      <Notice>
        <span className="text-base font-semibold text-foreground">곡은 아티스트로 등록한 뒤에 올릴 수 있어요</span>
        <span className="mt-1">설정에서 아티스트 이름과 대표 장르를 적으면 바로 등록돼요.</span>
        <Link href="/settings/artist" className={buttonVariants({ className: "mt-5 rounded-full" })}>
          아티스트 등록하기
        </Link>
      </Notice>
    )
  }

  return (
    <>
      {welcome && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-primary/15 px-4 py-3 text-sm text-primary">
          <BadgeCheck className="size-4 shrink-0" />
          아티스트 등록을 마쳤어요. 첫 곡을 올려 보세요!
        </p>
      )}
      <UploadForm />
    </>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}
