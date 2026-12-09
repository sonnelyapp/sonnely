/**
 * 컴퓨터 앱 설치 파일. 공개 저장소 siregon72/sonnely-releases 의 최신 Release에 같은 이름으로 올려요.
 * (코드 저장소는 비공개라 그 Release는 다른 사람이 못 받아요.) 파일 이름은 .github/workflows/desktop.yml 과 맞춰요.
 */
const RELEASES = "https://github.com/siregon72/sonnely-releases/releases/latest/download"

export type DesktopOs = "windows" | "mac"

export const DESKTOP_DOWNLOADS: Record<
  DesktopOs,
  { name: string; href: string; size: string; detail: string; firstRun: string }
> = {
  windows: {
    name: "Windows",
    href: `${RELEASES}/Sonnely-Windows-Setup.exe`,
    size: "2.2MB",
    detail: "Windows 10·11",
    firstRun: "처음 실행할 때 파란 경고 창이 뜨면 \"추가 정보\" → \"실행\"을 눌러 주세요.",
  },
  mac: {
    name: "Mac",
    href: `${RELEASES}/Sonnely-Mac.dmg`,
    size: "3.7MB",
    detail: "Apple Silicon·Intel 모두",
    firstRun:
      "처음 열 때 \"확인할 수 없다\"는 창이 뜨면 시스템 설정 → 개인정보 보호 및 보안 → \"그래도 열기\"를 눌러 주세요.",
  },
}
