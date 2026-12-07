import { cache, Suspense } from "react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { notFound } from "next/navigation"
import { BadgeCheck, Heart, Pencil, Repeat2, Upload } from "lucide-react"

import { PlaylistCard, PlaylistGrid } from "@/components/playlist/playlist-card"
import { FollowButton } from "@/components/profile/follow-button"
import { ShareButton } from "@/components/share-button"
import { TrackRow } from "@/components/track/track-row"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { buttonVariants } from "@/components/ui/button"
import { fetchFollowInfo } from "@/lib/follows"
import { formatCount, timeAgo } from "@/lib/format"
import { genreLabel } from "@/lib/genres"
import { fetchUserPlaylists } from "@/lib/playlists"
import { fetchProfileByHandle } from "@/lib/profiles"
import { fetchArtistTracks } from "@/lib/tracks"

const getProfile = cache(fetchProfileByHandle)

export async function generateMetadata({
  params,
}: PageProps<"/artist/[handle]">): Promise<Metadata> {
  const { handle } = await params
  const profile = await getProfile(handle)
  if (!profile) return { title: "아티스트를 찾을 수 없어요" }
  return {
    title: `${profile.displayName} (@${profile.handle})`,
    description: profile.bio ?? `${profile.displayName}의 곡을 Loop에서 들어보세요.`,
    openGraph: {
      type: "profile",
      siteName: "Loop",
      locale: "ko_KR",
      title: `${profile.displayName} | Loop`,
      description: profile.bio ?? `${profile.displayName}의 곡을 Loop에서 들어보세요.`,
      url: `/artist/${profile.handle}`,
      ...(profile.avatarUrl ? { images: [{ url: profile.avatarUrl, alt: profile.displayName }] } : {}),
    },
  }
}

export default function ArtistPage({ params }: PageProps<"/artist/[handle]">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-10">
      <Suspense fallback={<ArtistSkeleton />}>
        {params.then(({ handle }) => (
          <ArtistDetail handle={handle} />
        ))}
      </Suspense>
    </div>
  )
}

async function loadArtistPage(handle: string) {
  const profile = await getProfile(handle)
  if (!profile) return null
  const [tracks, follow, playlists] = await Promise.all([
    fetchArtistTracks(profile.id, { limit: 100 }),
    fetchFollowInfo(profile.id),
    fetchUserPlaylists(profile.id),
  ])
  await io()
  return { profile, tracks, follow, playlists, isMe: follow.viewerId === profile.id, now: Date.now() }
}

async function ArtistDetail({ handle }: { handle: string }) {
  const data = await loadArtistPage(handle)
  if (!data) notFound()
  const { profile, tracks, follow, playlists, isMe, now } = data

  const totalLoops = tracks.reduce((sum, t) => sum + t.stats.loops, 0)
  const totalLikes = tracks.reduce((sum, t) => sum + t.stats.likes, 0)

  return (
    <>
      <section className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:text-left">
        <Avatar className="size-28 sm:size-36">
          {profile.avatarUrl && (
            <AvatarImage src={profile.avatarUrl} alt="" referrerPolicy="no-referrer" />
          )}
          <AvatarFallback className="text-4xl font-bold">
            {profile.displayName.slice(0, 1)}
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {profile.isArtist ? (
            <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-primary sm:justify-start">
              <BadgeCheck className="size-4" aria-hidden />
              아티스트
              {profile.artistGenre && (
                <span className="font-normal text-muted-foreground">· {genreLabel(profile.artistGenre)}</span>
              )}
            </p>
          ) : (
            <p className="text-sm font-semibold text-muted-foreground">리스너</p>
          )}
          <h1 className="text-3xl font-extrabold tracking-tight break-words sm:text-4xl">
            {profile.displayName}
          </h1>
          <p className="text-muted-foreground">@{profile.handle}</p>
          <div className="flex flex-wrap justify-center gap-4 text-sm text-muted-foreground tabular-nums sm:justify-start">
            {profile.isArtist && <span>곡 {tracks.length}</span>}
            <span>팔로워 {formatCount(follow.followers)}</span>
            <span>팔로잉 {formatCount(follow.following)}</span>
            {profile.isArtist && (
              <>
                <span className="flex items-center gap-1.5">
                  <Repeat2 className="size-4" aria-hidden />
                  루프 {formatCount(totalLoops)}
                </span>
                <span className="flex items-center gap-1.5">
                  <Heart className="size-4" aria-hidden />
                  좋아요 {formatCount(totalLikes)}
                </span>
              </>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ShareButton
            path={`/artist/${profile.handle}`}
            title={`${profile.displayName} | Loop`}
            text={`${profile.displayName}의 곡을 Loop에서 들어 보세요`}
          />
          {isMe ? (
            <Link
              href="/settings/profile"
              className={buttonVariants({ variant: "outline", className: "shrink-0" })}
            >
              <Pencil />
              설정
            </Link>
          ) : (
            <FollowButton
              artistId={profile.id}
              handle={profile.handle}
              following={follow.viewerFollows}
              loggedIn={follow.viewerId !== null}
            />
          )}
        </div>
      </section>

      {profile.bio && (
        <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
          {profile.bio}
        </p>
      )}

      {(profile.isArtist || tracks.length > 0) && (
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">곡</h2>
        {tracks.length > 0 ? (
          <ul className="flex flex-col">
            {tracks.map((t) => (
              <TrackRow key={t.id} track={t} queue={tracks} meta={timeAgo(t.createdAt, now)} />
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-4 py-12 text-center text-sm text-muted-foreground">
            {isMe ? "아직 올린 곡이 없어요. 첫 곡을 올려보세요!" : "아직 올린 곡이 없어요."}
            {isMe && (
              <Link href="/upload" className={buttonVariants()}>
                <Upload />곡 올리기
              </Link>
            )}
          </div>
        )}
      </section>
      )}

      {/* 내 페이지인데 아직 리스너면 아티스트 등록을 안내해요 */}
      {isMe && !profile.isArtist && tracks.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground sm:flex-row sm:text-left">
          <BadgeCheck className="size-8 shrink-0 text-primary" />
          <div className="flex-1">
            <p className="font-semibold text-foreground">직접 만든 곡이 있나요?</p>
            <p>아티스트로 등록하면 곡을 올리고 차트에 오를 수 있어요.</p>
          </div>
          <Link href="/settings/artist" className={buttonVariants({ className: "rounded-full" })}>
            아티스트 등록
          </Link>
        </div>
      )}

      {playlists.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">플레이리스트</h2>
          {isMe && playlists.some((p) => !p.isPublic) && (
            <p className="-mt-2 text-xs text-muted-foreground">자물쇠가 붙은 비공개 플레이리스트는 나에게만 보여요.</p>
          )}
          <PlaylistGrid>
            {playlists.map((p) => (
              <li key={p.id}>
                <PlaylistCard playlist={p} />
              </li>
            ))}
          </PlaylistGrid>
        </section>
      )}
    </>
  )
}

function ArtistSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="아티스트 불러오는 중">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-end">
        <div className="size-28 animate-pulse rounded-full bg-muted sm:size-36" />
        <div className="flex flex-1 flex-col items-center gap-3 sm:items-start">
          <div className="h-10 w-48 animate-pulse rounded bg-muted" />
          <div className="h-5 w-32 animate-pulse rounded bg-muted" />
        </div>
      </div>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}
