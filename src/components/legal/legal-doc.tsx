import Link from "next/link"

import { isLegalDraft, LEGAL } from "@/lib/legal"
import { cn } from "@/lib/utils"

/** 이용약관·개인정보처리방침 공통 틀 */
export function LegalDoc({
  title,
  effectiveDate,
  other,
  children,
}: {
  title: string
  effectiveDate: string
  other: { href: string; label: string }
  children: React.ReactNode
}) {
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-10">
      <header className="flex flex-col gap-3 border-b pb-6">
        {isLegalDraft && (
          <p className="w-fit rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-400">
            초안이에요. 출시 전에 <code>src/lib/legal.ts</code>의 [대괄호] 값을 채워 주세요.
          </p>
        )}
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">
          시행일 {effectiveDate} ·{" "}
          <Link href={other.href} className="underline hover:text-foreground">
            {other.label}
          </Link>
        </p>
      </header>
      <div className="flex flex-col gap-10 text-[15px] leading-relaxed text-foreground/90">
        {children}
      </div>
    </article>
  )
}

export function Clause({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold text-foreground">{title}</h2>
      {children}
    </section>
  )
}

export function Items({ children, ordered }: { children: React.ReactNode; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul"
  return (
    <Tag className={cn("flex flex-col gap-1.5 pl-5", ordered ? "list-decimal" : "list-disc")}>
      {children}
    </Tag>
  )
}

/** 외부 사이트로 가는 링크 */
export function Ext({ href, children }: { href: string; children?: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
      {children ?? href.replace(/^https?:\/\//, "").replace(/\/$/, "")}
    </a>
  )
}

export function Contact() {
  const email = LEGAL.contactEmail
  return email.includes("@") ? (
    <a href={`mailto:${email}`} className="underline hover:text-foreground">
      {email}
    </a>
  ) : (
    <span>{email}</span>
  )
}
