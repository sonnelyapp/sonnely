"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { fetchAllPages, useAppleLoader } from "@/components/apple/use-apple-api"
import { CoverArt } from "@/components/cover-art"
import { toCollections } from "@/lib/apple/convert"
import type { AmPlaylist } from "@/lib/apple/types"
import { cn } from "@/lib/utils"

import { SideHeading } from "./side-nav"

/** 왼쪽 메뉴 아래: 내 Apple Music 플레이리스트 */
export function MyPlaylists() {
  const pathname = usePathname()
  const state = useAppleLoader("sidebar-playlists", async (music) =>
    toCollections(
      await fetchAllPages<AmPlaylist>(music, "/v1/me/library/playlists", { limit: 100 }, 200),
      "내 플레이리스트"
    )
  )

  // 연결 전에는 아래쪽 계정 칸의 "Apple Music 연결" 버튼이 안내를 맡아요
  if (state.status === "signed-out") return null

  return (
    <section className="flex flex-col">
      <SideHeading>플레이리스트</SideHeading>
      {state.status === "loading" && (
        <div className="flex flex-col gap-1.5 px-1" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-8 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}
      {state.status === "auth-expired" && (
        <p className="px-2.5 text-xs text-muted-foreground">연결이 끊겼어요. 다시 연결해 주세요.</p>
      )}
      {state.status === "error" && (
        <button
          type="button"
          onClick={state.retry}
          className="px-2.5 text-left text-xs text-muted-foreground hover:text-foreground hover:underline"
        >
          플레이리스트를 불러오지 못했어요. 다시 시도
        </button>
      )}
      {state.status === "done" && (
        <ul className="flex flex-col gap-px">
          {state.data.length === 0 && (
            <li className="px-2.5 text-xs text-muted-foreground">아직 플레이리스트가 없어요.</li>
          )}
          {state.data.map((p) => {
            const active = pathname === p.href
            return (
              <li key={p.id}>
                <Link
                  href={p.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm transition-colors",
                    active ? "bg-foreground font-semibold text-background" : "text-foreground/85 hover:bg-muted"
                  )}
                >
                  <CoverArt hue={p.coverHue} src={p.coverUrl} className="size-6 rounded" plain />
                  <span className="min-w-0 truncate">{p.title}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
