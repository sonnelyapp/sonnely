import { Repeat2 } from "lucide-react"

/** 로그인, 회원가입, 비밀번호 찾기 화면의 공통 틀 */
export function AuthShell({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-8 px-4 py-16">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <Repeat2 className="size-6" strokeWidth={2.5} />
        </span>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  )
}

export function FormMessage({ error, success }: { error?: string; success?: string }) {
  if (error) {
    return (
      <p role="alert" className="rounded-lg bg-destructive/15 px-4 py-3 text-sm text-destructive">
        {error}
      </p>
    )
  }
  if (success) {
    return (
      <p role="status" className="rounded-lg bg-primary/15 px-4 py-3 text-sm text-primary">
        {success}
      </p>
    )
  }
  return null
}

export function FormDivider({ label }: { label: string }) {
  return (
    <div className="flex w-full items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
