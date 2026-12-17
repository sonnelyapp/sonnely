// 웹 화면과 앱 사이의 다리. 페이지마다 가장 먼저 실행돼요 (main.rs의 initialization_script).
// - <html data-desktop="win32|darwin"> 를 붙여서 웹이 창 모양(끌기 영역, 창 버튼 자리)을 맞춰요
// - Windows: 제목 표시줄이 없어서 오른쪽 위에 창 버튼(최소화·최대화·닫기)을 그려요.
//   끌기는 웹의 `app-region: drag`(globals.css)를 WebView2가 그대로 처리해요
// - macOS: WKWebView는 `app-region`을 몰라서, data-drag 영역을 누르면 직접 창을 끌어요
// window.__SONNELY__ = { url, platform, version } 는 main.rs가 앞에 붙여 줘요.
;(() => {
  if (window.top !== window || window.__sonnelyBridge) return
  window.__sonnelyBridge = true

  const { platform } = window.__SONNELY__
  /** 창 기능 부르기 (capabilities/*.json 에서 허락한 것만 돼요) */
  const windowCommand = (command) => window.__TAURI_INTERNALS__?.invoke(`plugin:window|${command}`, { label: "main" })

  let lastTrayLang = null
  function syncTrayLocale() {
    const lang = document.documentElement.lang
    if (lang === lastTrayLang) return
    lastTrayLang = lang
    window.__TAURI_INTERNALS__?.invoke("set_tray_locale", { locale: lang }).catch(() => {})
  }

  /** 버튼·입력칸은 끌기에서 빼요 (globals.css 의 no-drag 와 같아요) */
  const INTERACTIVE = 'a, button, input, select, textarea, [role="button"], [role="tab"], [role="radio"]'

  /** 지금 창 위쪽에 보이는 화면이 밝은지 어두운지 */
  function currentTheme() {
    // 재생 화면처럼 늘 어두운 화면은 data-titlebar="dark" 를 달아요
    if (document.querySelector('[data-titlebar="dark"]')) return "dark"
    const theme = document.documentElement.getAttribute("data-theme")
    if (theme === "dark" || theme === "light") return theme
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  }

  // ── Windows 창 버튼 ──────────────────────────────────────────────

  /** 창 버튼 영역 높이와 버튼 하나 너비 (Windows 11 과 같아요). 웹 globals.css 의 .desktop-caption-inset 이 이만큼(46px × 3) 비워 둬요 */
  const CAPTION_HEIGHT = 40
  const BUTTON_WIDTH = 46
  /** Segoe Fluent Icons 글자 (최소화, 최대화, 이전 크기로, 닫기) */
  const GLYPH = { minimize: "", maximize: "", restore: "", close: "" }
  const CAPTION_LABELS = {
    ko: { minimize: "최소화", maximize: "최대화", restore: "이전 크기로", close: "닫기" },
    en: { minimize: "Minimize", maximize: "Maximize", restore: "Restore Down", close: "Close" },
  }

  function currentCaptionLabels() {
    return document.documentElement.lang === "ko" ? CAPTION_LABELS.ko : CAPTION_LABELS.en
  }

  const CAPTION_CSS = `
    :host {
      all: initial;
      position: fixed;
      top: 0;
      right: 0;
      z-index: 2147483647;
      display: flex;
      height: ${CAPTION_HEIGHT}px;
      app-region: no-drag;
      -webkit-app-region: no-drag;
      --fg: #18181b;
      --hover: rgba(0, 0, 0, 0.06);
      --press: rgba(0, 0, 0, 0.1);
    }
    :host([data-theme="dark"]) {
      --fg: #f4f4f5;
      --hover: rgba(255, 255, 255, 0.08);
      --press: rgba(255, 255, 255, 0.12);
    }
    button {
      all: unset;
      width: ${BUTTON_WIDTH}px;
      height: 100%;
      display: grid;
      place-items: center;
      color: var(--fg);
      font-family: "Segoe Fluent Icons", "Segoe MDL2 Assets";
      font-size: 10px;
      transition: background-color 0.1s;
    }
    button:hover { background: var(--hover); }
    button:active { background: var(--press); }
    button.close:hover { background: #c42b1c; color: #fff; }
    button.close:active { background: #b22a1b; color: #fff; }
    :host([data-blurred]) button:not(:hover) { opacity: 0.55; }
  `

  function createCaption() {
    const host = document.createElement("sonnely-caption")
    const root = host.attachShadow({ mode: "closed" })
    const labels = currentCaptionLabels()
    root.innerHTML = `<style>${CAPTION_CSS}</style>
      <button type="button" class="minimize" aria-label="${labels.minimize}" title="${labels.minimize}">${GLYPH.minimize}</button>
      <button type="button" class="maximize" aria-label="${labels.maximize}" title="${labels.maximize}">${GLYPH.maximize}</button>
      <button type="button" class="close" aria-label="${labels.close}" title="${labels.close}">${GLYPH.close}</button>`

    const minimize = root.querySelector(".minimize")
    const maximize = root.querySelector(".maximize")
    const close = root.querySelector(".close")
    minimize.addEventListener("click", () => windowCommand("minimize"))
    maximize.addEventListener("click", () => windowCommand("toggle_maximize"))
    close.addEventListener("click", () => windowCommand("close"))

    // 최대화 상태에 따라 아이콘을 바꿔요
    async function syncMaximized() {
      const maximized = await windowCommand("is_maximized").catch(() => false)
      maximize.textContent = maximized ? GLYPH.restore : GLYPH.maximize
      const labels = currentCaptionLabels()
      const label = maximized ? labels.restore : labels.maximize
      maximize.setAttribute("aria-label", label)
      maximize.title = label
    }

    function syncLabels() {
      const labels = currentCaptionLabels()
      minimize.setAttribute("aria-label", labels.minimize)
      minimize.title = labels.minimize
      close.setAttribute("aria-label", labels.close)
      close.title = labels.close
      syncMaximized()
    }
    addEventListener("resize", syncMaximized)
    host.syncLabels = syncLabels
    syncLabels()

    // 창이 비활성이면 버튼을 흐리게 (Windows 와 같아요)
    addEventListener("blur", () => host.setAttribute("data-blurred", ""))
    addEventListener("focus", () => host.removeAttribute("data-blurred"))
    return host
  }

  function startWindowsCaption() {
    const caption = createCaption()

    let lastLang = document.documentElement.lang
    let lastTheme = null
    function sync() {
      // 웹(React)이 화면을 다시 그리면서 빼 버려도 다시 붙여요
      if (!caption.isConnected) document.body.append(caption)
      const lang = document.documentElement.lang
      if (lang !== lastLang) {
        lastLang = lang
        caption.syncLabels()
      }
      const theme = currentTheme()
      if (theme !== lastTheme) {
        lastTheme = theme
        caption.setAttribute("data-theme", theme)
      }
    }

    let scheduled = false
    function scheduleSync() {
      if (scheduled) return
      scheduled = true
      requestAnimationFrame(() => {
        scheduled = false
        sync()
      })
    }

    sync()
    new MutationObserver(scheduleSync).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-titlebar", "lang"],
      childList: true,
      subtree: true,
    })
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", scheduleSync)
  }

  // ── macOS 창 끌기 ────────────────────────────────────────────────

  function startMacDrag() {
    document.addEventListener("mousedown", (event) => {
      if (event.button !== 0 || !(event.target instanceof Element)) return
      if (!event.target.closest("[data-drag]") || event.target.closest(INTERACTIVE)) return
      event.preventDefault()
      // 두 번 누르면 macOS 처럼 창을 키우거나 되돌려요
      windowCommand(event.detail === 2 ? "toggle_maximize" : "start_dragging")
    })
  }

  // ── 앱 알림 (업데이트를 받았을 때, update.rs) ───────────────────

  const NOTICE_CSS = `
    :host {
      all: initial;
      position: fixed;
      top: 52px;
      left: 50%;
      z-index: 2147483647;
      transform: translate(-50%, -8px);
      opacity: 0;
      transition: opacity 0.25s ease, transform 0.25s ease;
      pointer-events: none;
    }
    :host([data-show]) { opacity: 1; transform: translate(-50%, 0); }
    div {
      padding: 9px 16px;
      border-radius: 999px;
      background: rgba(20, 20, 20, 0.92);
      color: #fff;
      font: 500 13px/1.4 "Pretendard Variable", "Segoe UI", system-ui, sans-serif;
      box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25);
      white-space: nowrap;
    }
  `

  /** 화면 위쪽 가운데에 잠깐 뜨는 한 줄 알림 */
  window.__sonnelyNotice = (text) => {
    if (!document.body) return
    const host = document.createElement("sonnely-notice")
    const shadow = host.attachShadow({ mode: "closed" })
    const style = document.createElement("style")
    style.textContent = NOTICE_CSS
    const box = document.createElement("div")
    box.setAttribute("role", "status")
    box.textContent = text
    shadow.append(style, box)
    document.body.append(host)
    requestAnimationFrame(() => host.setAttribute("data-show", ""))
    setTimeout(() => {
      host.removeAttribute("data-show")
      setTimeout(() => host.remove(), 400)
    }, 6000)
  }

  // ── 시작 ─────────────────────────────────────────────────────────

  // 이 스크립트는 <html> 이 생기기도 전에 돌아요. 그래서 표시는 문서가 생긴 뒤에 붙여요
  function markDesktop() {
    const root = document.documentElement
    if (root && root.getAttribute("data-desktop") !== platform) root.setAttribute("data-desktop", platform)
  }

  function start() {
    markDesktop()
    syncTrayLocale()
    new MutationObserver(syncTrayLocale).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    })
    // 웹(React)이 <html> 속성을 다시 그려도 표시가 남게 해요
    new MutationObserver(markDesktop).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-desktop"],
    })
    if (platform === "win32") startWindowsCaption()
    if (platform === "darwin") startMacDrag()
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true })
  else start()
})()
