"use client"

import type { ReactNode, Ref } from "react"
import { ChevronRight } from "lucide-react"

import { PageTitle } from "@/components/pages/page-parts"
import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"

/** 설정 화면 맨 위 제목 */
export function SettingsTitle() {
  return <PageTitle>{useT().settings.title}</PageTitle>
}

export function SettingsList({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y overflow-hidden rounded-3xl border bg-card dark:divide-white/8 dark:border-transparent">
      {children}
    </div>
  )
}

/** 설정 한 줄. value 가 있으면 오른쪽에 현재 값과 > 가 붙어요 */
export function SettingsRow({
  label,
  value,
  danger,
  type = "button",
  onClick,
  ...rest
}: {
  label: string
  value?: string
  danger?: boolean
  type?: "button" | "submit"
  onClick?: () => void
  "aria-haspopup"?: "dialog"
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      {...rest}
      className={cn(
        "flex min-h-14 w-full items-center px-5 text-left text-[15px] transition-colors hover:bg-muted/60",
        danger && "text-destructive"
      )}
    >
      {label}
      {value !== undefined && (
        <span className="ml-auto flex items-center gap-0.5 text-sm text-muted-foreground">
          {value}
          <ChevronRight className="size-4" aria-hidden />
        </span>
      )}
    </button>
  )
}

/** 오른쪽에 켜기/끄기 스위치가 붙은 설정 한 줄 */
export function SettingsSwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-14 w-full items-center px-5 text-left text-[15px] transition-colors hover:bg-muted/60"
    >
      {label}
      <span
        aria-hidden
        className={cn(
          "ml-auto flex h-[1.625rem] w-[2.875rem] shrink-0 items-center rounded-full p-0.5 transition-colors",
          checked ? "bg-foreground" : "bg-foreground/20"
        )}
      >
        <span
          className={cn(
            "size-[1.375rem] rounded-full bg-background shadow transition-transform",
            checked ? "translate-x-5" : "translate-x-0"
          )}
        />
      </span>
    </button>
  )
}

/**
 * 설정에서 뜨는 선택창. 휴대폰은 아래에서 올라오고, 넓은 화면은 가운데에 떠요.
 * 열 때는 ref.current.showModal(). Esc나 바깥(어두운 부분)을 누르면 닫혀요.
 */
export function SettingsSheet({
  ref,
  id,
  title,
  onClose,
  children,
}: {
  ref: Ref<HTMLDialogElement>
  id: string
  title: string
  /** 닫히고 나서 (Esc, 바깥 누르기, close() 모두) */
  onClose?: () => void
  children: ReactNode
}) {
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}
      className={cn(
        "m-0 mt-auto w-full max-w-none rounded-t-2xl bg-popover p-0 text-popover-foreground shadow-2xl backdrop:bg-black/55",
        "animate-in duration-200 fade-in slide-in-from-bottom-8",
        "md:m-auto md:max-w-sm md:rounded-2xl md:slide-in-from-bottom-0 md:zoom-in-95"
      )}
    >
      <div className="px-2 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-2">
        <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-muted-foreground/40 md:hidden" aria-hidden />
        <h2 id={id} className="px-3 pt-1.5 pb-2.5 text-base font-extrabold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  )
}
