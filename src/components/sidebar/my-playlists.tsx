"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { useAppleProgressiveLoader } from "@/components/apple/use-apple-api"
import { CoverArt } from "@/components/cover-art"
import { loadLibraryPlaylists } from "@/components/library/load-library-playlists"
import { wasRemovedFromLibraryId } from "@/lib/apple/library"
import { LIBRARY_PLAYLISTS_KEY } from "@/lib/apple/me-cache"
import { useT } from "@/lib/i18n/locale"
import type { Collection } from "@/lib/types"
import { cn } from "@/lib/utils"

import { SideHeading } from "./side-nav"

/** 왼쪽 메뉴 아래: 내 Apple Music 플레이리스트 */
export function MyPlaylists() {
  const pathname = usePathname()
  // 보관함 플레이리스트 탭과 같은 키·로더라 한 번 받으면 서로 바로 보여요
  const state = useAppleProgressiveLoader<Collection[]>(LIBRARY_PLAYLISTS_KEY, loadLibraryPlaylists)
  const t = useT().playlists

  // 연결 전에는 아래쪽 계정 칸의 "Apple Music 연결" 버튼이 안내를 맡아요
  if (state.status === "signed-out") return null

  return (
    <section className="flex flex-col">
      <SideHeading>{t.heading}</SideHeading>
      {state.status === "loading" && (
        <div className="flex flex-col gap-1.5 px-1" aria-hidden>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-8 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}
      {state.status === "auth-expired" && (
        <p className="px-2.5 text-xs text-muted-foreground">{t.authExpired}</p>
      )}
      {state.status === "error" && (
        <button
          type="button"
          onClick={state.retry}
          className="px-2.5 text-left text-xs text-muted-foreground hover:text-foreground hover:underline"
        >
          {t.loadFailed}
        </button>
      )}
      {state.status === "done" && (
        <ul className="flex flex-col gap-px">
          {state.data.length === 0 && (
            <li className="px-2.5 text-xs text-muted-foreground">{t.empty}</li>
          )}
          {state.data.filter((p) => !wasRemovedFromLibraryId(p.id)).map((p) => {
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
