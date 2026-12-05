-- Loop 초기 DB 구조
-- Supabase 대시보드 > SQL Editor에 붙여넣고 실행하면 돼요.
-- 모든 테이블은 RLS(행 단위 접근 규칙)를 켜서, 브라우저에서 직접 접근해도
-- 남의 데이터를 고치거나 지울 수 없게 막아요.

-- ───────────────────────────────────────────
-- 장르
-- ───────────────────────────────────────────
create type public.genre as enum (
  'hiphop', 'rnb', 'ballad', 'band', 'electronic', 'pop', 'lofi', 'acoustic'
);

-- ───────────────────────────────────────────
-- 프로필: 로그인한 사용자 1명당 1개
-- ───────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text unique not null
    check (handle ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null
    check (char_length(display_name) between 1 and 30),
  bio text check (char_length(bio) <= 300),
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 회원가입하면 프로필을 자동으로 만들어요.
-- handle은 임시값(user_xxxxxxxx)으로 두고, 나중에 사용자가 바꿀 수 있어요.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, handle, display_name, avatar_url)
  values (
    new.id,
    'user_' || substr(replace(new.id::text, '-', ''), 1, 8),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'nickname', ''),
      '새 아티스트'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────────────────────────
-- 곡
-- ───────────────────────────────────────────
create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text check (char_length(description) <= 1000),
  genre public.genre not null,
  duration_sec integer not null check (duration_sec between 1 and 1200),
  -- R2에 저장된 음원/커버 파일 경로 (예: tracks/<id>.mp3)
  audio_key text not null,
  cover_key text,
  -- 커버 이미지가 없을 때 그라데이션 색
  cover_hue smallint not null default floor(random() * 360)
    check (cover_hue between 0 and 359),
  -- 파형 그림용 막대 높이 (0~1 사이 숫자 배열)
  waveform real[],
  -- 신고 누적 등으로 숨긴 곡
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index tracks_created_at_idx on public.tracks (created_at desc);
create index tracks_genre_created_at_idx on public.tracks (genre, created_at desc);
create index tracks_artist_idx on public.tracks (artist_id);

-- ───────────────────────────────────────────
-- 재생 기록: 루프 수와 차트 점수의 원천
-- ───────────────────────────────────────────
create type public.play_kind as enum ('start', 'listen30', 'complete');

create table public.play_events (
  id bigint generated always as identity primary key,
  track_id uuid not null references public.tracks (id) on delete cascade,
  -- 로그인한 사용자 또는 비로그인 청취자를 구분하는 값
  listener_key text not null,
  kind public.play_kind not null,
  played_on date not null default (now() at time zone 'Asia/Seoul')::date,
  created_at timestamptz not null default now(),
  -- 같은 사람은 곡당 하루에 종류별로 1번만 기록 (조작 방지)
  unique (track_id, listener_key, kind, played_on)
);

create index play_events_track_created_idx on public.play_events (track_id, created_at desc);

-- ───────────────────────────────────────────
-- 좋아요, 팔로우, 댓글, 신고
-- ───────────────────────────────────────────
create table public.likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  track_id uuid not null references public.tracks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, track_id)
);

create index likes_track_idx on public.likes (track_id, created_at desc);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create index comments_track_idx on public.comments (track_id, created_at desc);

create type public.report_reason as enum ('copyright', 'spam', 'offensive', 'other');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason public.report_reason not null,
  detail text check (char_length(detail) <= 500),
  created_at timestamptz not null default now(),
  unique (track_id, reporter_id)
);

-- ───────────────────────────────────────────
-- 차트 결과 저장 (1시간마다 예약 작업이 채워요)
-- ───────────────────────────────────────────
create type public.chart_kind as enum ('rising', 'ranking');

create table public.chart_entries (
  kind public.chart_kind not null,
  -- null이면 전체 장르 차트
  genre public.genre,
  rank integer not null check (rank > 0),
  track_id uuid not null references public.tracks (id) on delete cascade,
  score double precision not null,
  computed_at timestamptz not null default now()
);

create unique index chart_entries_slot_idx
  on public.chart_entries (kind, coalesce(genre::text, 'all'), rank);

-- ───────────────────────────────────────────
-- 접근 규칙 (RLS)
-- ───────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.tracks enable row level security;
alter table public.play_events enable row level security;
alter table public.likes enable row level security;
alter table public.follows enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
alter table public.chart_entries enable row level security;

-- 프로필: 누구나 보기, 본인만 수정
create policy "profiles are public" on public.profiles
  for select using (true);
create policy "users update own profile" on public.profiles
  for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- 곡: 숨김 아닌 곡은 누구나 보기(본인 곡은 숨김이어도 보임), 본인만 올리기·수정·삭제
create policy "visible tracks are public" on public.tracks
  for select using (not is_hidden or (select auth.uid()) = artist_id);
create policy "artists insert own tracks" on public.tracks
  for insert with check ((select auth.uid()) = artist_id and not is_hidden);
create policy "artists update own tracks" on public.tracks
  for update using ((select auth.uid()) = artist_id)
  with check ((select auth.uid()) = artist_id);
create policy "artists delete own tracks" on public.tracks
  for delete using ((select auth.uid()) = artist_id);

-- 수정할 수 있는 칸을 제한해요.
-- 예: 신고로 숨겨진 곡(is_hidden)을 본인이 다시 공개하지 못하게, 음원 파일을 바꿔치기하지 못하게
revoke update on public.tracks from anon, authenticated;
grant update (title, description, genre, cover_key) on public.tracks to authenticated;
revoke update on public.profiles from anon, authenticated;
grant update (handle, display_name, bio, avatar_url) on public.profiles to authenticated;

-- 재생 기록: 브라우저에서 직접 쓰지 못하게 막고, 서버(API)만 기록해요.
-- (정책을 만들지 않으면 RLS가 모든 접근을 막아요)

-- 좋아요: 누구나 보기, 본인 것만 추가·삭제
create policy "likes are public" on public.likes
  for select using (true);
create policy "users like as themselves" on public.likes
  for insert with check ((select auth.uid()) = user_id);
create policy "users unlike own likes" on public.likes
  for delete using ((select auth.uid()) = user_id);

-- 팔로우: 누구나 보기, 본인 것만 추가·삭제
create policy "follows are public" on public.follows
  for select using (true);
create policy "users follow as themselves" on public.follows
  for insert with check ((select auth.uid()) = follower_id);
create policy "users unfollow own follows" on public.follows
  for delete using ((select auth.uid()) = follower_id);

-- 댓글: 누구나 보기, 본인 것만 쓰기·삭제
create policy "comments are public" on public.comments
  for select using (true);
create policy "users comment as themselves" on public.comments
  for insert with check ((select auth.uid()) = user_id);
create policy "users delete own comments" on public.comments
  for delete using ((select auth.uid()) = user_id);

-- 신고: 본인이 한 신고만 보기, 본인 이름으로만 신고
create policy "users see own reports" on public.reports
  for select using ((select auth.uid()) = reporter_id);
create policy "users report as themselves" on public.reports
  for insert with check ((select auth.uid()) = reporter_id);

-- 차트: 누구나 보기 (쓰기는 서버 예약 작업만)
create policy "charts are public" on public.chart_entries
  for select using (true);
