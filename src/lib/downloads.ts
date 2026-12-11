/**
 * 컴퓨터 앱 설치 파일. 공개 저장소 siregon72/sonnely-releases 의 최신 Release에 같은 이름으로 올려요.
 * (설치된 앱도 이 저장소의 latest.json 으로 업데이트를 받아서 옮기지 않아요.) 파일 이름은 .github/workflows/desktop.yml 과 맞춰요.
 */
export const RELEASES = "https://github.com/siregon72/sonnely-releases/releases/latest/download"

export type DesktopOs = "windows" | "mac" | "linux"

/** 이름·주소·크기. 설명 문구는 말마다 달라서 src/components/landing/copy.ts 에 있어요 */
export const DESKTOP_DOWNLOADS: Record<DesktopOs, { name: string; href: string; size: string }> = {
  windows: { name: "Windows", href: `${RELEASES}/Sonnely-Windows-Setup.exe`, size: "2.2MB" },
  mac: { name: "Mac", href: `${RELEASES}/Sonnely-Mac.dmg`, size: "5.4MB" },
  // Linux 는 크롬 앱 창을 띄우는 작은 묶음이에요 (desktop/linux)
  linux: { name: "Linux", href: `${RELEASES}/Sonnely-Linux.deb`, size: "15KB" },
}

