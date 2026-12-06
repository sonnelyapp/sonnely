"use client"

import { useActionState, useState } from "react"
import { Loader2 } from "lucide-react"

import { FormMessage } from "@/components/auth/auth-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { deleteAccount, type DeleteAccountState } from "@/lib/profile/account-actions"

/** 회원 탈퇴. 실수로 누르지 않게 핸들을 직접 입력해야 버튼이 켜져요 */
export function DeleteAccount({ handle }: { handle: string }) {
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(deleteAccount, {})
  const [confirm, setConfirm] = useState("")
  const matches = confirm.trim().replace(/^@/, "").toLowerCase() === handle

  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-xl border border-destructive/40 p-5"
    >
      <h2 className="font-bold">회원 탈퇴</h2>
      <p className="text-sm text-muted-foreground">
        올린 곡과 음원·커버 파일, 좋아요, 댓글, 프로필이 모두 지워지고 되돌릴 수 없어요.
      </p>
      <FormMessage error={state.error} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="delete-confirm" className="text-sm font-normal">
          <span>
            계속하려면 내 핸들 <b className="font-semibold">{handle}</b>을(를) 입력하세요
          </span>
        </Label>
        <Input
          id="delete-confirm"
          name="confirm"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          disabled={pending}
          className="h-10 px-3"
        />
      </div>
      <Button
        type="submit"
        variant="destructive"
        className="w-fit"
        disabled={!matches || pending}
      >
        {pending && <Loader2 className="animate-spin" />}
        탈퇴하기
      </Button>
    </form>
  )
}
