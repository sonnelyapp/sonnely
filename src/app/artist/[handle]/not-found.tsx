import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"

export default function ArtistNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">아티스트를 찾을 수 없어요</h1>
      <p className="text-sm text-muted-foreground">
        주소가 잘못됐거나, 아티스트가 핸들을 바꿨을 수 있어요.
      </p>
      <Link href="/" className={buttonVariants({ className: "mt-3" })}>
        차트로 가기
      </Link>
    </div>
  )
}
