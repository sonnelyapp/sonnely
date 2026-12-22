"use client"

import { useEffect, useId, useRef, useState } from "react"
import Form from "next/form"
import { useRouter } from "next/navigation"
import { Clock, Search } from "lucide-react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-provider"
import { fetchSuggestions, type Suggestions, type TopResult } from "@/lib/apple/search-suggestions"
import { useT } from "@/lib/i18n/locale"
import { addRecentSearch, clearRecentSearches, useRecentSearches } from "@/lib/recent-searches"
import { SEARCH_MAX_LENGTH } from "@/lib/search"
import { cn } from "@/lib/utils"

/** 글자를 멈추고 이만큼 지나면 추천을 물어봐요 */
const SUGGEST_DELAY_MS = 180

type Option =
  | { id: string; kind: "recent" | "term"; text: string }
  | { id: string; kind: "top"; item: TopResult }

/**
 * /search?q= 로 이동하는 검색창. 자바스크립트 없이도 동작해요.
 * 누르면 최근 검색어를, 글자를 치면 Apple Music 추천 검색어와 바로가기(아티스트·곡·앨범)를 아래에 보여 줘요.
 */
export function SearchBox({
  defaultValue,
  autoFocus,
  className,
  inputClassName,
  panelClassName,
  placeholder,
}: {
  defaultValue?: string
  placeholder?: string
  autoFocus?: boolean
  className?: string
  inputClassName?: string
  /** 추천 목록 크기·위치 (좁은 왼쪽 메뉴에서는 넓게 펼쳐요) */
  panelClassName?: string
}) {
  const { music } = useAppleMusic()
  const { play } = usePlayer()
  const t = useT().search
  const router = useRouter()
  const recents = useRecentSearches()
  const fieldPlaceholder = placeholder ?? t.placeholder
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const [value, setValue] = useState(defaultValue ?? "")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [result, setResult] = useState<{ term: string; data: Suggestions } | null>(null)

  const typed = value.trim()

  // autoFocus는 화면을 받자마자 브라우저가 초점을 줘서 onFocus가 안 불려요. 그때도 최근 검색을 열어요
  useEffect(() => {
    if (document.activeElement === inputRef.current) setOpen(true)
  }, [])

  useEffect(() => {
    if (!open || !typed || !music) return
    let alive = true
    const timer = setTimeout(() => {
      fetchSuggestions(music, typed).then(
        (data) => {
          if (alive) setResult({ term: typed, data })
        },
        () => {
          // 추천은 없어도 검색은 돼요. 실패한 검색어에 앞 검색어의 추천을 남기지 않아요
          if (alive) setResult(null)
        }
      )
    }, SUGGEST_DELAY_MS)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [open, typed, music])

  // 새 추천이 오기 전까지는 앞의 추천을 그대로 보여 줘서 목록이 깜빡이지 않게 해요
  const suggestions = typed ? result?.data : undefined
  const options: Option[] = typed
    ? [
        ...(suggestions?.terms ?? []).map((text) => ({ id: `term-${text}`, kind: "term" as const, text })),
        ...(suggestions?.top ?? []).map((item) => ({ id: item.key, kind: "top" as const, item })),
      ]
    : recents.map((text) => ({ id: `recent-${text}`, kind: "recent" as const, text }))
  const showPanel = open && options.length > 0
  const activeOption = showPanel ? options[active] : undefined

  const close = () => {
    setOpen(false)
    setActive(-1)
  }

  const choose = (option: Option) => {
    close()
    inputRef.current?.blur()
    if (option.kind !== "top") {
      addRecentSearch(option.text)
      setValue(option.text)
      router.push(`/search?q=${encodeURIComponent(option.text)}`)
      return
    }
    // 바로가기는 친 글자 대신 고른 이름(아티스트·곡)을 최근 검색에 남겨요
    addRecentSearch(option.item.title)
    if (option.item.track) play(option.item.track, [option.item.track])
    else router.push(option.item.href)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // WebKit reports the Enter that ends IME composition with isComposing false and keyCode 229.
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!open) {
        setOpen(true)
        return
      }
      if (options.length === 0) return
      e.preventDefault()
      const step = e.key === "ArrowDown" ? 1 : -1
      // 맨 끝 다음은 검색창(-1)으로 돌아가요
      setActive((i) => {
        const next = i + step
        if (next < -1) return options.length - 1
        return next >= options.length ? -1 : next
      })
      return
    }
    if (e.key === "Enter" && activeOption) {
      e.preventDefault()
      choose(activeOption)
      return
    }
    if (e.key === "Escape" && showPanel) {
      e.preventDefault()
      e.stopPropagation()
      close()
    }
  }

  return (
    <Form
      action="/search"
      role="search"
      className={cn("relative", className)}
      onSubmit={() => {
        addRecentSearch(value)
        close()
      }}
    >
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        ref={inputRef}
        type="search"
        name="q"
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={close}
        onKeyDown={onKeyDown}
        autoFocus={autoFocus}
        maxLength={SEARCH_MAX_LENGTH}
        placeholder={fieldPlaceholder}
        aria-label={t.placeholder}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-activedescendant={activeOption ? `${listId}-${active}` : undefined}
        className={cn(
          "h-10 w-full rounded-full border border-transparent bg-muted pr-4 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          inputClassName
        )}
      />
      {showPanel && (
        <div
          // 목록을 눌러도 검색창 초점이 나가지 않게 해요 (나가면 목록이 먼저 닫혀요)
          onMouseDown={(e) => e.preventDefault()}
          className={cn(
            "absolute top-full left-0 z-50 mt-1.5 w-full overflow-hidden rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg",
            panelClassName
          )}
        >
          {!typed && (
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
          <ul id={listId} role="listbox" aria-label={typed ? t.suggestions : t.recent}>
            {options.map((option, index) => (
              <li
                key={option.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onClick={() => choose(option)}
                onMouseMove={() => setActive(index)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg px-2 text-sm",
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
      )}
    </Form>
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
        // eslint-disable-next-line @next/next/no-img-element -- Apple 커버는 이미 알맞은 크기로 받아요
        <img
          src={item.image}
          alt=""
          className={cn("size-9 shrink-0 bg-muted object-cover", item.round ? "rounded-full" : "rounded-md")}
        />
      ) : (
        <span className={cn("size-9 shrink-0 bg-muted", item.round ? "rounded-full" : "rounded-md")} aria-hidden />
      )}
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{item.title}</span>
        <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
      </span>
    </>
  )
}
