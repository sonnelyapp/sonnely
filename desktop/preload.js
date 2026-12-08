// 웹 화면과 앱 사이의 다리.
// - <html data-desktop="win32|darwin|linux"> 를 붙여서 웹이 창 모양(끌기 영역, 창 버튼 자리)을 맞춰요
// - 화면 모드·재생 화면이 바뀌면 창 버튼 색을 바꿔 달라고 앱에 알려요

const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("sonnelyDesktop", {
  platform: process.platform,
  retry: () => ipcRenderer.send("sonnely:retry"),
})

let lastTheme = null

/** 지금 창 위쪽에 보이는 화면이 밝은지 어두운지 */
function currentTheme() {
  // 재생 화면처럼 늘 어두운 화면은 data-titlebar="dark" 를 달아요
  if (document.querySelector('[data-titlebar="dark"]')) return "dark"
  const theme = document.documentElement.getAttribute("data-theme")
  if (theme === "dark" || theme === "light") return theme
  // 앱 안내 화면(offline.html)처럼 data-theme 이 없으면 기기 설정을 따라요
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function syncTitleBar() {
  const theme = currentTheme()
  if (theme === lastTheme) return
  lastTheme = theme
  ipcRenderer.send("sonnely:title-bar", theme)
}

let scheduled = false
function scheduleSync() {
  if (scheduled) return
  scheduled = true
  requestAnimationFrame(() => {
    scheduled = false
    syncTitleBar()
  })
}

function start() {
  const root = document.documentElement
  root.setAttribute("data-desktop", process.platform)
  syncTitleBar()
  new MutationObserver(scheduleSync).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme", "data-titlebar"],
    childList: true,
    subtree: true,
  })
}

if (document.documentElement) start()
else document.addEventListener("DOMContentLoaded", start, { once: true })
