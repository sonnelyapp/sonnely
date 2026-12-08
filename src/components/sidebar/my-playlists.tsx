"use client"

import Link from "next/link"

import { ConnectPrompt } from "@/components/apple/connect-prompt"
import { fetchAllPages, useAppleLoader } from "@/components/apple/use-apple-api"
import { CoverArt } from "@/components/cover-art"
import { toCollections } from "@/lib/apple/convert"
import type { AmPlaylist } from "@/lib/apple/types"

const rowClass = "flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/60"

/** 왼쪽 메뉴 아래: 내 Apple Music 플레이리스트 */
export function MyPlaylists() {
  const state = useAppleLoader("sidebar-playlists", async (music) =>
    toCollections(
      await fetchAllPages<AmPlaylist>(music, "/v1/me/library/playlists", { limit: 100 }, 200),
      "내 플레이리스트"
    )
  )

  if (state.status === "signed-out") {
    return (
      <div className="mx-1">
        <ConnectPrompt
          compact
          title="내 플레이리스트"
          description="Apple Music을 연결하면 내 플레이리스트를 여기서 바로 열 수 있어요."
        />
      </div>
    )
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-2">
      <h2 className="px-3 text-xs font-bold tracking-wide text-muted-foreground">내 플레이리스트</h2>
      {state.status === "loading" && (
        <div className="flex flex-col gap-2 px-2" aria-hidden>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}
      {state.status === "error" && (
        <p className="px-3 text-xs text-muted-foreground">플레이리스트를 불러오지 못했어요.</p>
      )}
      {state.status === "done" && (
        <ul className="-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 [scrollbar-width:thin]">
          {state.data.length === 0 && (
            <li className="px-3 text-xs text-muted-foreground">아직 플레이리스트가 없어요.</li>
          )}
          {state.data.map((p) => (
            <li key={p.id}>
              <Link href={p.href} className={rowClass}>
                <CoverArt hue={p.coverHue} src={p.coverUrl} className="size-9" />
                <span className="min-w-0 truncate text-sm font-semibold">{p.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
