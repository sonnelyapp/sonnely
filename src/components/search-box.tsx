"use client"

import { useEffect, useId, useRef, useState } from "react"
import Form from "next/form"
import { useRouter } from "next/navigation"

import { NavIcon } from "@/components/nav-icon"
import { usePlayer } from "@/components/player/player-context"
import { useT } from "@/lib/i18n/locale"
import { addRecentSearch } from "@/lib/recent-searches"
import { SEARCH_MAX_LENGTH } from "@/lib/search"
import { cn } from "@/lib/utils"
import { SearchSuggestionsPanel } from "./search-suggestions-panel"
import { useSearchOptions, type SearchOption } from "./use-search-options"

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
  panelClassName?: string
}) {
  const { play } = usePlayer()
  const t = useT().search
  const router = useRouter()
  const fieldPlaceholder = placeholder ?? t.placeholder
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const [value, setValue] = useState(defaultValue ?? "")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const options = useSearchOptions(value.trim(), open)
  const showPanel = open && options.length > 0
  const activeOption = showPanel ? options[active] : undefined

  // The browser can focus the field before hydration.
  useEffect(() => {
    if (document.activeElement === inputRef.current) setOpen(true)
  }, [])

  const close = () => {
    setOpen(false)
    setActive(-1)
  }

  const choose = (option: SearchOption) => {
    close()
    inputRef.current?.blur()
    if (option.kind !== "top") {
      addRecentSearch(option.text)
      setValue(option.text)
      router.push(`/search?q=${encodeURIComponent(option.text)}`)
      return
    }
    // Save the selected title even if the typed query differs.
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
      <NavIcon
        name="magnifying-glass"
        className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-muted-foreground"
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
          "h-10 w-full rounded-full border border-transparent bg-muted pr-4 pl-10 text-sm outline-none transition-colors hover:bg-foreground/12 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          inputClassName
        )}
      />
      {showPanel && (
        <SearchSuggestionsPanel
          listId={listId}
          options={options}
          active={active}
          onActivate={setActive}
          onChoose={choose}
          className={panelClassName}
        />
      )}
    </Form>
  )
}
