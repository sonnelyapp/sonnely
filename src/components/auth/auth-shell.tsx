import { CoverArt } from "@/components/cover-art"
import { Logo, LogoMark } from "@/components/logo"

/** 위쪽에 떠 있는 커버 세 장 (곡마다 다른 그라데이션처럼 보여요) */
const FLOATING_COVERS = [
  { hue: 30, className: "left-0 top-8 w-24 -rotate-12 sm:w-28" },
  { hue: 150, className: "left-1/2 top-0 z-10 w-28 -translate-x-1/2 rotate-2 sm:w-32" },
  { hue: 265, className: "right-0 top-10 w-24 rotate-12 sm:w-28" },
]

/**
 * 로그인, 회원가입, 비밀번호 찾기 화면의 공통 틀.
 * showcase를 켜면 위쪽에 초록 빛과 떠 있는 커버가 나와요 (로그인·회원가입).
 */
export function AuthShell({
  title,
  description,
  showcase = false,
  children,
}: {
  title: React.ReactNode
  description: string
  showcase?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="relative isolate overflow-hidden">
      {showcase && (
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 h-96 bg-[radial-gradient(110%_80%_at_50%_0%,color-mix(in_oklch,var(--primary)_35%,transparent),transparent_70%)]"
        />
      )}
      <div className="mx-auto flex max-w-sm flex-col items-center gap-8 px-4 py-12 sm:py-16">
        {showcase ? (
          <div className="flex w-full flex-col items-center gap-5 text-center">
            <div aria-hidden className="relative h-36 w-72 sm:h-40 sm:w-80">
              {FLOATING_COVERS.map((c) => (
                <CoverArt
                  key={c.hue}
                  hue={c.hue}
                  className={`absolute rounded-2xl shadow-2xl shadow-black/40 ${c.className}`}
                />
              ))}
            </div>
            <Logo />
            <div className="flex flex-col gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
              <p className="text-sm text-muted-foreground">{description}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center">
            <LogoMark className="size-12" />
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        )}
        {children}
      </div>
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
