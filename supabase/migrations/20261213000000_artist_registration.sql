-- 아티스트 등록
-- 가입하면 누구나 "리스너"로 시작해서 곡을 듣고, 좋아요·댓글·플레이리스트를 쓸 수 있어요.
-- 곡을 올리려면 설정에서 아티스트로 등록해야 해요 (아티스트 이름, 대표 장르, 권리 동의).
-- Supabase 대시보드 > SQL Editor에 붙여넣고 실행하면 돼요.

alter table public.profiles
  add column if not exists is_artist boolean not null default false,
  add column if not exists artist_genre public.genre,
  add column if not exists artist_since timestamptz,
  -- "내가 권리를 가진 곡만 올린다"에 동의한 시각
  add column if not exists rights_agreed_at timestamptz;

-- 이미 곡을 올린 사람은 아티스트로 바꿔 둬요 (대표 장르는 가장 많이 올린 장르)
update public.profiles p
set
  is_artist = true,
  artist_since = coalesce(p.artist_since, first_track.created_at),
  artist_genre = coalesce(p.artist_genre, top_genre.genre)
from
  (select artist_id, min(created_at) as created_at from public.tracks group by artist_id) first_track,
  lateral (
    select t.genre from public.tracks t
    where t.artist_id = first_track.artist_id
    group by t.genre order by count(*) desc limit 1
  ) top_genre
where first_track.artist_id = p.id and not p.is_artist;

-- is_artist 등 새 칸은 직접 고칠 수 없어요 (기존 grant는 handle, display_name, bio, avatar_url만).
-- 등록은 아래 함수로만 해요.
create or replace function public.register_as_artist(p_name text, p_genre public.genre, p_agree boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
begin
  if v_uid is null then
    raise exception 'login required' using errcode = '28000';
  end if;
  if not coalesce(p_agree, false) then
    raise exception 'rights agreement required' using errcode = '22023';
  end if;
  if char_length(v_name) not between 1 and 30 then
    raise exception 'invalid artist name' using errcode = '22023';
  end if;
  if p_genre is null then
    raise exception 'genre required' using errcode = '22023';
  end if;

  update public.profiles
  set
    display_name = v_name,
    artist_genre = p_genre,
    is_artist = true,
    artist_since = coalesce(artist_since, now()),
    rights_agreed_at = now()
  where id = v_uid;
end;
$$;

revoke all on function public.register_as_artist(text, public.genre, boolean) from public, anon;
grant execute on function public.register_as_artist(text, public.genre, boolean) to authenticated;

-- 곡은 아티스트로 등록한 사람만 올릴 수 있어요
drop policy if exists "artists insert own tracks" on public.tracks;
create policy "artists insert own tracks" on public.tracks
  for insert to authenticated
  with check (
    (select auth.uid()) = artist_id
    and not is_hidden
    and exists (select 1 from public.profiles p where p.id = artist_id and p.is_artist)
  );
