-- 플레이리스트: 내가 고른 곡을 모아 이름을 붙이고, 공개하면 다른 사람도 볼 수 있어요.
-- 곡 순서는 담은 순서예요.

create table public.playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 60),
  description text check (char_length(description) <= 300),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index playlists_owner_idx on public.playlists (owner_id, updated_at desc);

create table public.playlist_tracks (
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  track_id uuid not null references public.tracks (id) on delete cascade,
  added_at timestamptz not null default now(),
  -- 같은 곡은 한 번만 담겨요
  primary key (playlist_id, track_id)
);

create index playlist_tracks_order_idx on public.playlist_tracks (playlist_id, added_at);
create index playlist_tracks_track_idx on public.playlist_tracks (track_id);

-- ───────────────────────────────────────────
-- 접근 규칙
-- ───────────────────────────────────────────
alter table public.playlists enable row level security;
alter table public.playlist_tracks enable row level security;

-- 공개 플레이리스트는 누구나, 비공개는 만든 사람만 볼 수 있어요
create policy "public or own playlists are visible" on public.playlists
  for select using (is_public or (select auth.uid()) = owner_id);
create policy "users create own playlists" on public.playlists
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "owners update playlists" on public.playlists
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "owners delete playlists" on public.playlists
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- 이름·소개·공개 여부만 바꿀 수 있어요 (만든 사람은 못 바꿔요)
revoke insert, update on public.playlists from anon;
revoke update on public.playlists from authenticated;
grant update (title, description, is_public, updated_at) on public.playlists to authenticated;

-- 담긴 곡: 플레이리스트를 볼 수 있으면 볼 수 있고, 만든 사람만 넣고 뺄 수 있어요.
-- 넣을 때는 나에게 보이는 곡(숨김 아닌 곡)만 넣을 수 있어요.
create policy "playlist tracks follow playlist visibility" on public.playlist_tracks
  for select using (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id and (p.is_public or p.owner_id = (select auth.uid()))
    )
  );
create policy "owners add playlist tracks" on public.playlist_tracks
  for insert to authenticated with check (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.owner_id = (select auth.uid())
    )
    and exists (select 1 from public.tracks t where t.id = track_id)
  );
create policy "owners remove playlist tracks" on public.playlist_tracks
  for delete to authenticated using (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.owner_id = (select auth.uid())
    )
  );

revoke insert, update, delete on public.playlist_tracks from anon;
revoke update on public.playlist_tracks from authenticated;

-- ───────────────────────────────────────────
-- 개수 제한: 한 사람당 플레이리스트 100개, 플레이리스트당 곡 300개
-- ───────────────────────────────────────────
create or replace function public.enforce_playlist_limits()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if tg_table_name = 'playlists' then
    if (select count(*) from public.playlists where owner_id = new.owner_id) >= 100 then
      raise exception 'playlist limit reached' using errcode = 'P0001';
    end if;
  else
    if (select count(*) from public.playlist_tracks where playlist_id = new.playlist_id) >= 300 then
      raise exception 'playlist track limit reached' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger playlists_limit
  before insert on public.playlists
  for each row execute function public.enforce_playlist_limits();
create trigger playlist_tracks_limit
  before insert on public.playlist_tracks
  for each row execute function public.enforce_playlist_limits();

-- 곡을 넣거나 빼면 플레이리스트의 수정 시각을 바꿔요 (보관함에서 최근 바뀐 순으로 보여줘요)
create or replace function public.touch_playlist()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.playlists set updated_at = now()
   where id = coalesce(new.playlist_id, old.playlist_id);
  return null;
end;
$$;

create trigger playlist_tracks_touch
  after insert or delete on public.playlist_tracks
  for each row execute function public.touch_playlist();

revoke all on function public.enforce_playlist_limits() from public, anon, authenticated;
revoke all on function public.touch_playlist() from public, anon, authenticated;
