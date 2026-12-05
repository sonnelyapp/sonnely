import Link from "next/link"

import { GENRES, type GenreId } from "@/lib/genres"
import { cn } from "@/lib/utils"

/** 장르 칩. 주소(?genre=...)로 상태를 저장해서 링크 공유도 돼요 */
export function GenreFilter({ active }: { active?: GenreId }) {
  const items = [{ id: undefined, label: "전체" }, ...GENRES]

  return (
    <nav aria-label="장르 필터" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex w-max gap-2">
        {items.map((genre) => {
          const selected = genre.id === active
          return (
            <li key={genre.id ?? "all"}>
              <Link
                href={genre.id ? `/?genre=${genre.id}` : "/"}
                scroll={false}
                aria-current={selected ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-full border px-3.5 text-sm font-medium transition-colors",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                )}
              >
                {genre.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
