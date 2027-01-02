import { PageTint } from "./page-tint"

/** The cover, large and blurred, behind the top of its own page. It runs under the menu and scrolls away */
export function CoverBackdrop({ hue, src }: { hue: number; src?: string }) {
  return (
    <>
      <PageTint hue={hue} src={src} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] overflow-hidden opacity-45 [mask-image:linear-gradient(#000,rgb(0_0_0/0.72)_38%,rgb(0_0_0/0.24)_72%,transparent)] dark:opacity-55"
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element -- the page has already loaded this cover
          <img src={src} alt="" className="size-full scale-125 object-cover blur-3xl saturate-150" />
        )}
      </div>
    </>
  )
}
