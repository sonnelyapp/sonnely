"use client"

import { GENRES, type GenreId } from "@/lib/genres"
import { cn } from "@/lib/utils"

/** 장르 고르기 칩 (업로드·곡 수정 화면에서 같이 써요) */
export function GenrePicker({
  value,
  onChange,
  disabled,
}: {
  value: GenreId | null
  onChange: (genre: GenreId) => void
  disabled?: boolean
}) {
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium">장르</legend>
      <div className="flex flex-wrap gap-2">
        {GENRES.map((g) => (
          <label
            key={g.id}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center rounded-full border px-3.5 text-sm font-medium transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              value === g.id
                ? "border-primary bg-primary text-primary-foreground"
                : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            )}
          >
            <input
              type="radio"
              name="genre"
              value={g.id}
              checked={value === g.id}
              onChange={() => onChange(g.id)}
              className="sr-only"
            />
            {g.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
