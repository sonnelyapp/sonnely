"use client"

import { useActionState, useRef, useState } from "react"
import { Loader2 } from "lucide-react"

import { FormMessage } from "@/components/auth/auth-shell"
import { SettingsRow, SettingsSheet } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { deleteAccount, type DeleteAccountState } from "@/lib/profile/account-actions"

/**
 * 설정 > 앱: "회원 탈퇴" 한 줄. 누르면 확인 창이 떠요.
 * 실수로 누르지 않게 핸들을 직접 입력해야 탈퇴 버튼이 켜져요.
 */
export function DeleteAccountRow({ handle }: { handle: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(deleteAccount, {})
  const [confirm, setConfirm] = useState("")
  const matches = confirm.trim().replace(/^@/, "").toLowerCase() === handle

  return (
    <div>
      <SettingsRow label="회원 탈퇴" danger aria-haspopup="dialog" onClick={() => dialogRef.current?.showModal()} />
      <SettingsSheet ref={dialogRef} id="delete-dialog-title" title="회원 탈퇴">
        <form action={action} className="flex flex-col gap-4 px-3 pb-1">
          <p className="text-sm leading-relaxed text-muted-foreground">
            올린 곡과 음원·커버 파일, 좋아요, 댓글, 프로필이 모두 지워지고 되돌릴 수 없어요.
          </p>
          <label className="flex flex-col gap-2 text-sm">
            <span>
              계속하려면 <b className="font-semibold">{handle}</b>을(를) 입력하세요
            </span>
            <Input
              name="confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              disabled={pending}
              className="h-11 px-3"
            />
          </label>
          <FormMessage error={state.error} />
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              className="h-11"
              disabled={pending}
              onClick={() => dialogRef.current?.close()}
            >
              취소
            </Button>
            <Button type="submit" variant="destructive" className="h-11" disabled={!matches || pending}>
              {pending && <Loader2 className="animate-spin" />}
              탈퇴하기
            </Button>
          </div>
        </form>
      </SettingsSheet>
    </div>
  )
}
