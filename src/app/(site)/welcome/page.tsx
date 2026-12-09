import type { Metadata } from "next"
import { Expand, GalleryHorizontal, Keyboard, Library, MicVocal, Radio } from "lucide-react"

import { DownloadCards, HeroActions } from "@/components/landing/download-actions"
import { Equalizer } from "@/components/landing/equalizer"
import { LANDING_ORIGIN } from "@/lib/site"

export const metadata: Metadata = {
  title: { absolute: "Sonnely — Apple Music을 더 즐겁게" },
  description: "가사가 흐르고 앨범 커버가 화면을 채우는 Apple Music 플레이어. Windows·Mac 앱으로 들어요.",
  // 이 페이지는 sonnely.app 첫 화면이에요 (/welcome 은 안에서만 쓰는 주소)
  alternates: { canonical: LANDING_ORIGIN },
}

const FEATURES = [
  { icon: MicVocal, title: "흐르는 가사", text: "부르는 단어까지 따라 채워지는 실시간 가사" },
  { icon: Expand, title: "몰입 모드", text: "커버와 가사로 화면을 가득 채워서 들어요" },
  { icon: GalleryHorizontal, title: "진열대", text: "앨범 커버를 넘기면서 다음 곡을 골라요" },
  { icon: Library, title: "내 보관함 그대로", text: "Apple Music 보관함·플레이리스트를 그대로 불러와요" },
  { icon: Radio, title: "신곡과 라디오", text: "새로 나온 곡, 차트, 라디오 방송을 한곳에서" },
  { icon: Keyboard, title: "컴퓨터에 맞게", text: "단축키, 취침 타이머, 창 하나로 가볍게" },
]

const FAQ = [
  {
    q: "Apple Music 구독이 필요한가요?",
    a: "네. Sonnely는 Apple Music을 더 즐겁게 듣는 플레이어라서, 곡 전체를 들으려면 Apple Music 구독이 필요해요. 연결하지 않으면 30초 미리 듣기만 돼요.",
  },
  {
    q: "돈을 내야 하나요?",
    a: "아니요, Sonnely는 무료예요.",
  },
  {
    q: "내 Apple ID 정보를 Sonnely가 보관하나요?",
    a: "아니요. 로그인은 Apple 창에서 하고, 연결 정보는 내 브라우저·컴퓨터에만 남아요.",
  },
  {
    q: "휴대폰이나 브라우저에서도 들을 수 있나요?",
    a: "지금은 Windows·Mac 컴퓨터 앱으로만 들을 수 있어요. 휴대폰 앱은 준비 중이에요.",
  },
  {
    q: "설치할 때 경고 창이 떠요",
    a: "아직 회사 인증서로 서명하지 않아서 그래요. Windows는 \"추가 정보 → 실행\", Mac은 \"시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기\"를 누르면 돼요.",
  },
]

/** sonnely.app 첫 화면: 소개 + 컴퓨터 앱 받기 */
export default function WelcomePage() {
  return (
    <>
      <section className="mx-auto flex max-w-4xl flex-col items-center gap-7 px-5 pt-16 pb-14 text-center md:pt-24">
        <Equalizer />
        <h1 className="text-5xl leading-[1.08] font-extrabold tracking-tight text-balance md:text-7xl">
          Apple Music을
          <br />
          더 즐겁게
        </h1>
        <p className="max-w-xl text-lg text-balance text-muted-foreground">
          가사가 흐르고 앨범 커버가 화면을 채우는 플레이어. 가벼운 컴퓨터 앱으로 들어요.
        </p>
        <HeroActions />
      </section>

      <section aria-label="재생 화면 미리보기" className="mx-auto max-w-5xl px-5">
        <NowPlayingPreview />
      </section>

      <section className="mx-auto max-w-5xl px-5 py-24">
        <h2 className="mb-10 text-center text-3xl font-extrabold tracking-tight">듣는 순간을 더 크게</h2>
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-muted">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="download" className="scroll-mt-20 border-t bg-muted/40">
        <div className="mx-auto max-w-5xl px-5 py-20">
          <h2 className="text-center text-3xl font-extrabold tracking-tight">Sonnely 받기</h2>
          <p className="mt-3 mb-10 text-center text-muted-foreground">
            설치 파일이 몇 MB밖에 안 돼요. 받아서 열고 Apple Music을 연결하면 끝이에요.
          </p>
          <DownloadCards />
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-20">
        <h2 className="mb-6 text-2xl font-extrabold tracking-tight">자주 묻는 것</h2>
        <div className="divide-y border-y">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {q}
                <span className="text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  )
}

/** 몰입 모드를 닮은 그림 (스크린샷 대신, 가사는 지어낸 문장이에요) */
function NowPlayingPreview() {
  const lines = ["창가에 내려앉은 오후의 빛", "천천히 번지는 멜로디 위로", "오늘도 너를 다시 들어", "끝나지 않을 것처럼"]
  const current = 2

  return (
    <div className="overflow-hidden rounded-[2rem] border bg-neutral-950 p-6 text-white shadow-2xl shadow-black/10 md:p-12">
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-14">
        <div className="mx-auto w-full max-w-xs md:max-w-none">
          <div className="grid aspect-square place-items-center rounded-2xl bg-gradient-to-br from-neutral-700 to-neutral-900 shadow-xl">
            <Equalizer className="scale-150 text-white/85" />
          </div>
          <div className="mt-5">
            <p className="font-bold">오후의 멜로디</p>
            <p className="text-sm text-white/55">Sonnely</p>
          </div>
          <div className="mt-4 h-1 rounded-full bg-white/15">
            <div className="h-full w-2/5 rounded-full bg-white/80" />
          </div>
        </div>
        <div className="flex flex-col gap-4 text-left text-2xl leading-snug font-extrabold md:text-3xl">
          {lines.map((line, i) => (
            <p key={line} className={i === current ? "text-white" : "text-white/25"}>
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  )
}
