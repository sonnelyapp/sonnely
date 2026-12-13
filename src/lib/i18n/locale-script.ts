/** 플레이어 화면 말. 저장한 값이 없으면 영어예요 */
export const LOCALES = ["en", "ko"] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = "en"

export const LOCALE_STORAGE_KEY = "sonnely:locale"

/** 날짜·시각 형식에 쓰는 지역 (Intl) */
export const INTL_LOCALE: Record<Locale, string> = { en: "en-US", ko: "ko-KR" }

export function parseLocale(raw: string): Locale | undefined {
  return LOCALES.find((l) => l === raw)
}

/**
 * 첫 화면을 그리기 전에 <html lang> 을 저장한 말로 바꾸는 스크립트 (플레이어 화면에서만 써요).
 * 화면 문구는 서버에서 영어로 그리고, 한국어를 고른 사람은 하이드레이션 뒤에 바뀌어요.
 */
export const LOCALE_SCRIPT = `(function(){var l=null;try{l=localStorage.getItem(${JSON.stringify(LOCALE_STORAGE_KEY)})}catch(e){}document.documentElement.lang=l==="ko"?"ko":"en"})()`
