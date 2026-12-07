"use client"

import { useActionState, useState } from "react"

import { FormMessage } from "@/components/auth/auth-shell"
import { FormField, SubmitButton } from "@/components/auth/form-field"
import { type ArtistFormState, registerAsArtist } from "@/lib/artist/actions"
import { GENRES } from "@/lib/genres"
import { cn } from "@/lib/utils"

/** 아티스트 등록 폼: 이름, 대표 장르, 권리 동의 */
export function ArtistRegisterForm({
  name,
  genre,
  isArtist,
}: {
  name: string
  genre: string | null
  isArtist: boolean
}) {
  const [state, action] = useActionState<ArtistFormState, FormData>(registerAsArtist, {})
  const [picked, setPicked] = useState(state.fields?.genre ?? genre ?? "")

  return (
    <form action={action} className="flex flex-col gap-6">
      <FormMessage error={state.error} />
      <FormField
        label="아티스트 이름"
        name="name"
        defaultValue={state.fields?.name ?? name}
        maxLength={30}
        required
        hint="곡 페이지와 차트에 이 이름으로 나와요. 프로필 닉네임도 같이 바뀌어요."
      />

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium">대표 장르</legend>
        <input type="hidden" name="genre" value={picked} />
        <div className="flex flex-wrap gap-2">
          {GENRES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setPicked(g.id)}
              aria-pressed={picked === g.id}
              className={cn(
                "h-9 rounded-full border px-4 text-sm font-semibold transition-colors",
                picked === g.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">곡마다 장르는 따로 고를 수 있어요.</p>
      </fieldset>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-4 text-sm leading-relaxed">
        <input
          type="checkbox"
          name="agree"
          defaultChecked={state.fields?.agree ?? isArtist}
          required
          className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
        />
        <span>
          <b className="font-semibold">내가 권리를 가진 곡만 올릴게요.</b>
          <span className="mt-1 block text-muted-foreground">
            직접 만들었거나 올려도 된다고 허락받은 곡만 올릴 수 있어요. 다른 사람의 곡을 올리면 숨겨지거나
            계정이 정지될 수 있어요.
          </span>
        </span>
      </label>

      <SubmitButton>{isArtist ? "저장하기" : "아티스트로 등록하기"}</SubmitButton>
    </form>
  )
}
