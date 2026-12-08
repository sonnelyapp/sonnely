/** 화면 모드를 저장하는 곳 (브라우저 localStorage) */
export const THEME_STORAGE_KEY = "sonnely:theme"

/** 휴대폰 브라우저 위쪽 막대 색 (화면 바탕색과 맞춰요) */
export const THEME_COLORS = { light: "#fafbfc", dark: "#0b0b0b" } as const

/**
 * 첫 화면을 그리기 전에 <html data-theme> 을 정하는 스크립트.
 * 저장한 모드가 없거나 "system" 이면 기기 설정(밝게/어둡게)을 따라가요.
 * 이렇게 해야 새로고침할 때 화면이 잠깐 하얗게 번쩍이지 않아요.
 * (저장소가 막힌 브라우저에서도 기기 설정은 따라가요)
 */
export const THEME_SCRIPT = `(function(){var t=null;try{t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")})()`
