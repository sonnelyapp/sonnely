"use client"

import { useActionState } from "react"
import Link from "next/link"

import { FormMessage } from "@/components/auth/auth-shell"
import { FormField, SubmitButton } from "@/components/auth/form-field"
import { Label } from "@/components/ui/label"
import { type ProfileFormState, updateProfile } from "@/lib/profile/actions"

export function ProfileForm({
  displayName,
  handle,
  bio,
}: {
  displayName: string
  handle: string
  bio: string
}) {
  const [state, action] = useActionState<ProfileFormState, FormData>(updateProfile, {})
  const values = { displayName, handle, bio, ...state.fields }

  return (
    <form action={action} className="flex flex-col gap-5">
      <FormMessage error={state.error} />
      <FormField
        label="닉네임"
        name="displayName"
        defaultValue={values.displayName}
        maxLength={30}
        required
        hint="차트와 곡 페이지에 보이는 이름이에요."
      />
      <FormField
        label="핸들"
        name="handle"
        defaultValue={values.handle}
        maxLength={21}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        required
        hint="영어 소문자, 숫자, _ 로 3~20자. 프로필 주소가 loop/artist/핸들 이 돼요."
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="field-bio">소개</Label>
        <textarea
          id="field-bio"
          name="bio"
          defaultValue={values.bio}
          maxLength={300}
          rows={4}
          placeholder="어떤 음악을 만드는지, 어디서 활동하는지…"
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        />
      </div>
      <SubmitButton>저장하기</SubmitButton>
      <Link
        href={`/artist/${handle}`}
        className="text-center text-sm text-muted-foreground hover:text-foreground"
      >
        취소
      </Link>
    </form>
  )
}
