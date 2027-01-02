"use client"

import { useMemo } from "react"
import { Menu } from "@base-ui/react/menu"
import { ArrowDownUp, Check } from "lucide-react"

import { INTL_LOCALE } from "@/lib/i18n/locale-script"
import { useLocale, useT } from "@/lib/i18n/locale"
import { storedSetting } from "@/lib/stored-setting"
import type { Collection, Track } from "@/lib/types"
import { cn } from "@/lib/utils"

/** 정렬을 고를 수 있는 보관함 탭 */
export type SortTab = "songs" | "albums" | "playlists"
type LibrarySort = "added-desc" | "added-asc" | "title" | "artist"

const SORT_LABEL: Record<LibrarySort, "addedDesc" | "addedAsc" | "title" | "artist"> = {
  "added-desc": "addedDesc",
  "added-asc": "addedAsc",
  title: "title",
  artist: "artist",
}

/** 탭마다 고를 수 있는 순서. 플레이리스트는 아티스트가 없어요 */
const OPTIONS: Record<SortTab, LibrarySort[]> = {
  songs: ["added-desc", "added-asc", "title", "artist"],
  albums: ["added-desc", "added-asc", "title", "artist"],
  playlists: ["added-desc", "added-asc", "title"],
}

/** 탭마다 고른 순서를 기기에 저장해요. 기본은 최근 추가순 */
const SETTINGS = Object.fromEntries(
  (Object.keys(OPTIONS) as SortTab[]).map((tab) => [
    tab,
    storedSetting<LibrarySort>(`sonnely:library-sort:${tab}`, "added-desc", (raw) =>
      (OPTIONS[tab] as string[]).includes(raw) ? (raw as LibrarySort) : undefined
    ),
  ])
) as Record<SortTab, ReturnType<typeof storedSetting<LibrarySort>>>


type SortKeys = { title: string; artist: string; dateAdded?: string }

export const trackSortKeys = (t: Track): SortKeys => ({ title: t.title, artist: t.artistName, dateAdded: t.dateAdded })
export const collectionSortKeys = (c: Collection): SortKeys => ({
  title: c.title,
  artist: c.subtitle,
  dateAdded: c.dateAdded,
})

function addedTime(keys: SortKeys): number {
  const time = keys.dateAdded ? Date.parse(keys.dateAdded) : NaN
  return Number.isNaN(time) ? -Infinity : time
}

function sortItems<T>(items: T[], sort: LibrarySort, keysOf: (item: T) => SortKeys, collator: Intl.Collator): T[] {
  const keyed = items.map((item) => ({ item, keys: keysOf(item) }))
  const byTitle = (a: SortKeys, b: SortKeys) => collator.compare(a.title, b.title)
  keyed.sort(({ keys: a }, { keys: b }) => {
    switch (sort) {
      case "added-desc":
        return addedTime(b) - addedTime(a) || byTitle(a, b)
      case "added-asc": {
        // 날짜가 없는 항목은 어느 쪽이든 맨 뒤로 보내요
        const ta = addedTime(a)
        const tb = addedTime(b)
        if (ta === -Infinity || tb === -Infinity) return tb - ta || byTitle(a, b)
        return ta - tb || byTitle(a, b)
      }
      case "artist":
        return collator.compare(a.artist, b.artist) || byTitle(a, b)
      case "title":
        return byTitle(a, b)
    }
  })
  return keyed.map(({ item }) => item)
}

/**
 * 보관함 목록을 고른 순서로 정렬해요.
 * Apple이 담은 날짜(dateAdded)를 안 주는 목록이면 날짜순 선택지를 빼고 제목순으로 보여 줘요.
 * 보관함은 앞에서부터 최대 500개만 받아서, 그 안에서 정렬해요.
 */
export function useLibrarySort<T>(tab: SortTab, items: T[], keysOf: (item: T) => SortKeys) {
  const chosen = SETTINGS[tab].useValue()
  const locale = useLocale()
  const dated = useMemo(() => items.some((item) => keysOf(item).dateAdded), [items, keysOf])
  const options = OPTIONS[tab].filter((o) => dated || !o.startsWith("added"))
  const sort = options.includes(chosen) ? chosen : "title"
  const collator = useMemo(
    () => new Intl.Collator(INTL_LOCALE[locale], { numeric: true, sensitivity: "base" }),
    [locale]
  )
  const sorted = useMemo(() => sortItems(items, sort, keysOf, collator), [items, sort, keysOf, collator])
  return { sorted, sort, options, setSort: SETTINGS[tab].set }
}

const popupClass = cn(
  "min-w-44 rounded-2xl bg-popover/80 backdrop-blur-2xl backdrop-saturate-150 p-1.5 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none",
  "origin-(--transform-origin) transition-[scale,opacity] duration-150",
  "data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0"
)

const itemClass = cn(
  "flex h-9 w-full cursor-default items-center gap-2.5 rounded-xl px-2.5 text-sm outline-none select-none",
  "data-[highlighted]:bg-muted"
)

/** 보관함 목록 오른쪽 위 "정렬" 버튼. 누르면 순서를 고르는 메뉴가 떠요 */
export function SortMenu({
  value,
  options,
  onChange,
  className,
}: {
  value: LibrarySort
  options: LibrarySort[]
  onChange: (next: LibrarySort) => void
  className?: string
}) {
  const labels = useT().library.sort
  const label = (option: LibrarySort) => labels[SORT_LABEL[option]]
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={labels.button(label(value))}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:bg-muted data-[popup-open]:text-foreground",
          className
        )}
      >
        <ArrowDownUp className="size-4" aria-hidden />
        {label(value)}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={4} collisionPadding={8} className="z-50">
          <Menu.Popup className={popupClass}>
            <Menu.RadioGroup value={value} onValueChange={(next: LibrarySort) => onChange(next)}>
              {options.map((option) => (
                <Menu.RadioItem key={option} value={option} className={itemClass} closeOnClick>
                  {label(option)}
                  <Menu.RadioItemIndicator className="ml-auto">
                    <Check className="size-4" strokeWidth={2.6} aria-hidden />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
