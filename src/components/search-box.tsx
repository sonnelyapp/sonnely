import Form from "next/form"
import { Search } from "lucide-react"

import { cn } from "@/lib/utils"

export const SEARCH_MAX_LENGTH = 50

/** /search?q= 로 이동하는 검색창. 자바스크립트 없이도 동작해요 */
export function SearchBox({
  defaultValue,
  autoFocus,
  className,
  inputClassName,
  placeholder = "곡, 앨범, 아티스트 검색",
}: {
  defaultValue?: string
  placeholder?: string
  autoFocus?: boolean
  className?: string
  inputClassName?: string
}) {
  return (
    <Form action="/search" role="search" className={cn("relative", className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        maxLength={SEARCH_MAX_LENGTH}
        placeholder={placeholder}
        aria-label="곡, 앨범, 아티스트 검색"
        autoComplete="off"
        className={cn(
          "h-10 w-full rounded-full border border-transparent bg-muted pr-4 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          inputClassName
        )}
      />
    </Form>
  )
}
