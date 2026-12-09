// 설치 파일을 만들 때 VMP 서명을 해요 (electron-builder afterSign).
//
// Apple Music 전곡은 Widevine DRM이라, castlabs VMP 서명이 없으면 라이선스가 거절돼요 (README 참고).
// 서명은 Sonnely.exe 내용으로 만들어져서, 아이콘·버전 정보를 넣은(=exe를 고친) 뒤에 해야 해요.
// electron-builder는 아이콘 넣기와 코드 서명이 끝난 다음 afterSign을 불러요. 그래서 여기서 해요.

const { execFileSync } = require("node:child_process")
const fs = require("node:fs")
const path = require("node:path")

/** castlabs-evs가 깔린 파이썬. Windows는 보통 py 런처예요 */
const PYTHON = process.env.PYTHON || (process.platform === "win32" ? "py" : "python3")

exports.default = async function vmpSign({ appOutDir, electronPlatformName }) {
  if (electronPlatformName !== "win32") {
    throw new Error("지금은 Windows 설치 파일만 VMP 서명을 해요. macOS는 Mac에서 따로 설정해야 해요.")
  }
  // 개발용 electron.exe의 서명 파일이 같이 복사돼 와요. 이름이 바뀐 exe에는 쓸모없어서 지워요
  const stale = path.join(appOutDir, "electron.exe.sig")
  if (fs.existsSync(stale)) fs.rmSync(stale)

  const run = (...args) => execFileSync(PYTHON, ["-m", "castlabs_evs.vmp", ...args, appOutDir], { stdio: "inherit" })
  run("sign-pkg")
  run("verify-pkg")
}
