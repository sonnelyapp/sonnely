"use client"

import { useRef } from "react"
import { Check } from "lucide-react"

import { SettingsRow, SettingsSheet } from "@/components/settings/settings-ui"
import { type Locale, LOCALES, setLocale, useLocale, useT } from "@/lib/i18n/locale"

/** 말 이름은 그 말로 써요 (잘못 골라도 자기 말을 찾을 수 있게) */
const LOCALE_NAMES: Record<Locale, string> = { en: "English", ko: "한국어" }

/** 설정 > 앱: "Language · English >" 한 줄 (화면 모드 바로 아래). 누르면 선택창이 떠요 */
export function LanguageSetting() {
  const locale = useLocale()
  const t = useT().settings.language
  const dialogRef = useRef<HTMLDialogElement>(null)

  const pick = (next: Locale) => {
    setLocale(next)
    dialogRef.current?.close()
  }

  return (
    <div>
      <SettingsRow
        label={t.label}
        value={LOCALE_NAMES[locale]}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      />
      <SettingsSheet ref={dialogRef} id="language-dialog-title" title={t.label}>
        <div role="radiogroup" aria-labelledby="language-dialog-title">
          {LOCALES.map((l) => {
            const on = l === locale
            return (
              <button
                key={l}
                type="button"
                role="radio"
                lang={l}
                aria-checked={on}
                onClick={() => pick(l)}
                className="flex min-h-12 w-full items-center rounded-lg px-3 text-[15px] transition-colors hover:bg-muted/60"
              >
                {LOCALE_NAMES[l]}
                {on && <Check className="ml-auto size-[18px]" strokeWidth={2.6} aria-hidden />}
              </button>
            )
          })}
        </div>
      </SettingsSheet>
    </div>
  )
}
