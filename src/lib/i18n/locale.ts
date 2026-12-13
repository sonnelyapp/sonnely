"use client"

import { useEffect } from "react"

import { storedSetting } from "@/lib/stored-setting"

import { type Dictionary, en } from "./en"
import { ko } from "./ko"
import { DEFAULT_LOCALE, type Locale, LOCALE_STORAGE_KEY, parseLocale } from "./locale-script"

export { type Locale, LOCALES } from "./locale-script"
export type { Dictionary } from "./en"

const DICTIONARIES: Record<Locale, Dictionary> = { en, ko }

/**
 * 고른 말 (기기에 저장, 기본은 영어).
 * 서버 HTML과 하이드레이션 첫 화면은 늘 영어라서, 영어 사용자는 깜빡임이 없어요.
 * 한국어를 고른 사람은 첫 화면에서 잠깐 영어였다가 바뀌어요.
 */
const setting = storedSetting<Locale>(LOCALE_STORAGE_KEY, DEFAULT_LOCALE, parseLocale)

export const useLocale = setting.useValue

/** 지금 말의 화면 문구 */
export function useT(): Dictionary {
  return DICTIONARIES[useLocale()]
}

export function setLocale(locale: Locale) {
  setting.set(locale)
  document.documentElement.lang = locale
}

/**
 * 말을 바꾸면(다른 탭에서 바꿔도) <html lang> 을 따라 바꿔요.
 * 첫 화면 전에는 LOCALE_SCRIPT 가 붙여요. 플레이어 화면 틀(layout)에 하나만 둬요.
 */
export function LocaleWatcher() {
  const locale = useLocale()
  useEffect(() => {
    // 하이드레이션 첫 렌더에서는 locale 이 서버 기본값(en)이라, 저장된 값을 직접 읽어요
    document.documentElement.lang = setting.read()
  }, [locale])
  return null
}
