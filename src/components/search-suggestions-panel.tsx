import { Clock, Search } from "lucide-react"

import type { TopResult } from "@/lib/apple/search-suggestions"
import { useT } from "@/lib/i18n/locale"
import { clearRecentSearches } from "@/lib/recent-searches"
import { cn } from "@/lib/utils"
import type { SearchOption } from "./use-search-options"

export function SearchSuggestionsPanel({
  listId,
  options,
  active,
  onActivate,
  onChoose,
  className,
}: {
  listId: string
  options: SearchOption[]
  active: number
  onActivate: (index: number) => void
  onChoose: (option: SearchOption) => void
  className?: string
}) {
  const t = useT().search
  const recent = options[0]?.kind === "recent"

  return (
    <div
      // Keep focus on the input until the click selects an option.
      onMouseDown={(e) => e.preventDefault()}
      className={cn(
        "absolute top-full left-0 z-50 mt-2 w-full overflow-hidden rounded-3xl border bg-popover/80 backdrop-blur-2xl backdrop-saturate-150 p-2 text-popover-foreground shadow-lg",
        className
      )}
    >
      {recent && (
        <div className="flex items-center justify-between px-2 pt-1 pb-1.5">
          <span className="text-xs font-semibold text-muted-foreground">{t.recent}</span>
          <button
            type="button"
            onClick={() => clearRecentSearches()}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            {t.clear}
          </button>
        </div>
      )}
      <ul id={listId} role="listbox" aria-label={recent ? t.recent : t.suggestions}>
        {options.map((option, index) => (
          <li
            key={option.id}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            onClick={() => onChoose(option)}
            onMouseMove={() => onActivate(index)}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-2xl px-2 text-sm",
              option.kind === "top" ? "py-1.5" : "py-2",
              index === active && "bg-muted"
            )}
          >
            {option.kind === "top" ? (
              <TopResultRow item={option.item} />
            ) : (
              <>
                {option.kind === "recent" ? (
                  <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                ) : (
                  <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className="truncate">{option.text}</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function TopResultRow({ item }: { item: TopResult }) {
  const t = useT().search
  const subtitle =
    item.resultKind === "artist"
      ? t.artist
      : item.resultKind === "album"
        ? t.albumBy(item.by ?? "")
        : item.resultKind === "playlist"
          ? t.playlistBy(item.by)
          : t.songBy(item.by ?? "")
  return (
    <>
      {item.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- Artwork already has the requested dimensions.
        <img
          src={item.image}
          alt=""
          className={cn("size-9 shrink-0 bg-muted object-cover", item.round ? "rounded-full" : "rounded-lg")}
        />
      ) : (
        <span className={cn("size-9 shrink-0 bg-muted", item.round ? "rounded-full" : "rounded-lg")} aria-hidden />
      )}
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{item.title}</span>
        <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
      </span>
    </>
  )
}
