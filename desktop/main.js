// Sonnely 컴퓨터 앱 (Windows·macOS)
//
// 웹 Sonnely 화면을 창 하나에 띄워요. Apple Music 곡은 DRM(Widevine)으로 보호돼서,
// 일반 Electron 대신 castlabs Electron(Widevine 포함)을 써요.
// Apple 개인 키는 앱에 넣지 않아요. 토큰은 서버(/api/apple-music/token)가 만들어요.

const path = require("node:path")
const { app, BrowserWindow, components, ipcMain, nativeTheme, shell } = require("electron")

/** 띄울 주소. 설치 파일로 깐 앱은 실제 사이트, `npm start` 개발 중에는 `pnpm dev` 로 켠 웹. SONNELY_URL 로 바꿀 수 있어요 */
const APP_URL = process.env.SONNELY_URL || (app.isPackaged ? "https://sonnely.app" : "http://localhost:3000")
const APP_ORIGIN = new URL(APP_URL).origin

/** Apple ID 로그인 창은 앱 안 팝업으로 열어야 MusicKit 이 결과를 받아요 */
const AUTH_HOSTS = [/(^|\.)apple\.com$/, /(^|\.)icloud\.com$/]

const isMac = process.platform === "darwin"

/** 창 바탕색 (웹 화면 바탕색과 같아요) */
const BACKGROUND = { light: "#fafbfc", dark: "#0b0b0b" }
/** Windows 창 버튼 색. 바탕은 투명이라 아래 웹 헤더가 그대로 비쳐요 */
const TITLE_BAR = {
  light: { color: "#00000000", symbolColor: "#18181b" },
  dark: { color: "#00000000", symbolColor: "#f4f4f5" },
}
/** Windows 창 버튼(최소화·최대화·닫기) 영역 높이. 웹 헤더(64px) 위쪽에 겹쳐요 */
const TITLE_BAR_HEIGHT = 40

// "Electron/45..", "Sonnely/0.1.0" 표시를 빼서 일반 Chrome 처럼 보이게 해요 (일부 서비스가 막을 수 있어요)
app.userAgentFallback = app.userAgentFallback
  .replace(/ Electron\/\S+/, "")
  .replace(` ${app.getName()}/${app.getVersion()}`, "")

/** @type {BrowserWindow | null} */
let mainWindow = null

function isAuthUrl(url) {
  try {
    const { protocol, hostname } = new URL(url)
    return protocol === "https:" && AUTH_HOSTS.some((re) => re.test(hostname))
  } catch {
    return false
  }
}

function isAppUrl(url) {
  try {
    return new URL(url).origin === APP_ORIGIN
  } catch {
    return false
  }
}

function openExternal(url) {
  if (/^https?:\/\//.test(url)) void shell.openExternal(url)
}

function createWindow() {
  const theme = nativeTheme.shouldUseDarkColors ? "dark" : "light"

  const win = new BrowserWindow({
    title: "Sonnely",
    width: 1280,
    height: 820,
    minWidth: 940,
    minHeight: 600,
    show: false,
    backgroundColor: BACKGROUND[theme],
    // 제목 표시줄을 숨기고 웹 헤더를 그 자리에 써요
    titleBarStyle: "hidden",
    ...(isMac
      ? { trafficLightPosition: { x: 18, y: 24 } }
      : { titleBarOverlay: { ...TITLE_BAR[theme], height: TITLE_BAR_HEIGHT } }),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // 창을 내려도 음악·진행 시간이 멈추지 않게 해요
      backgroundThrottling: false,
    },
  })
  mainWindow = win

  win.once("ready-to-show", () => win.show())

  // 새 창: Apple ID 로그인만 앱 안 팝업, 나머지 링크는 기본 브라우저로
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAuthUrl(url)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 520,
          height: 720,
          parent: win,
          autoHideMenuBar: true,
          backgroundColor: "#ffffff",
        },
      }
    }
    if (isAppUrl(url)) {
      void win.loadURL(url)
    } else {
      openExternal(url)
    }
    return { action: "deny" }
  })

  // 다른 사이트로 넘어가는 링크는 앱 안이 아니라 브라우저에서 열어요
  win.webContents.on("will-navigate", (event, url) => {
    if (isAppUrl(url) || url.startsWith("file:")) return
    event.preventDefault()
    openExternal(url)
  })

  // 서버에 못 닿으면 안내 화면을 보여 주고, 다시 시도할 수 있게 해요
  win.webContents.on("did-fail-load", (_event, code, _desc, url, isMainFrame) => {
    // -3 = 사용자가 이동을 취소함 (오류 아님)
    if (!isMainFrame || code === -3 || !isAppUrl(url)) return
    void win.loadFile(path.join(__dirname, "offline.html"), { query: { url: APP_URL } })
  })

  win.on("closed", () => {
    if (mainWindow === win) mainWindow = null
  })

  void win.loadURL(APP_URL)
}

// 웹 화면 모드(라이트·다크)·재생 화면에 맞춰 창 버튼 색을 바꿔요
ipcMain.on("sonnely:title-bar", (event, theme) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win || isMac || !(theme in TITLE_BAR)) return
  win.setTitleBarOverlay({ ...TITLE_BAR[theme], height: TITLE_BAR_HEIGHT })
})

// 안내 화면의 "다시 시도"
ipcMain.on("sonnely:retry", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  if (win) void win.loadURL(APP_URL)
})

// 두 번 켜면 새 창 대신 원래 창을 앞으로 가져와요
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(async () => {
    // Widevine(DRM) 모듈이 준비돼야 Apple Music 전체 곡이 재생돼요
    try {
      await components.whenReady()
      console.log("[sonnely] Widevine 준비됨:", JSON.stringify(components.status()))
    } catch (error) {
      console.error("[sonnely] Widevine 준비 실패 (미리 듣기만 될 수 있어요):", error)
    }
    createWindow()

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on("window-all-closed", () => {
    if (!isMac) app.quit()
  })
}
