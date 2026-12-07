-- 알림: 누가 나를 팔로우했거나, 내 곡에 좋아요·댓글을 남겼을 때
-- 알림은 브라우저에서 직접 만들 수 없고, 팔로우·좋아요·댓글이 저장될 때 DB가 자동으로 만들어요.
-- 팔로우·좋아요를 취소하거나 댓글을 지우면 알림도 같이 지워져요.

create type public.notification_kind as enum ('follow', 'like', 'comment');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  -- 알림을 받는 사람
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- 알림을 만든 사람 (팔로우·좋아요·댓글을 한 사람)
  actor_id uuid not null references public.profiles (id) on delete cascade,
  kind public.notification_kind not null,
  track_id uuid references public.tracks (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (user_id <> actor_id)
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- 본인 알림만 보고, 읽음 표시(read_at)만 바꿀 수 있어요
alter table public.notifications enable row level security;

create policy "users see own notifications" on public.notifications
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "users mark own notifications read" on public.notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ───────────────────────────────────────────
-- 팔로우 → 팔로우 받은 사람에게 알림
-- ───────────────────────────────────────────
create or replace function public.notify_follow()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- 팔로우를 껐다 켰다 해도 알림이 쌓이지 않게 이전 것을 지우고 새로 만들어요
    delete from public.notifications
     where kind = 'follow' and user_id = new.following_id and actor_id = new.follower_id;
    insert into public.notifications (user_id, actor_id, kind)
    values (new.following_id, new.follower_id, 'follow');
    return new;
  end if;
  delete from public.notifications
   where kind = 'follow' and user_id = old.following_id and actor_id = old.follower_id;
  return old;
end;
$$;

create trigger follows_notify
  after insert or delete on public.follows
  for each row execute function public.notify_follow();

-- ───────────────────────────────────────────
-- 좋아요 → 곡 주인에게 알림 (내 곡에 내가 누른 건 제외)
-- ───────────────────────────────────────────
create or replace function public.notify_like()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_artist uuid;
begin
  if tg_op = 'INSERT' then
    select t.artist_id into v_artist from public.tracks t where t.id = new.track_id;
    if v_artist is null or v_artist = new.user_id then
      return new;
    end if;
    delete from public.notifications
     where kind = 'like' and track_id = new.track_id and actor_id = new.user_id;
    insert into public.notifications (user_id, actor_id, kind, track_id)
    values (v_artist, new.user_id, 'like', new.track_id);
    return new;
  end if;
  delete from public.notifications
   where kind = 'like' and track_id = old.track_id and actor_id = old.user_id;
  return old;
end;
$$;

create trigger likes_notify
  after insert or delete on public.likes
  for each row execute function public.notify_like();

-- ───────────────────────────────────────────
-- 댓글 → 곡 주인에게 알림 (내 곡에 내가 쓴 건 제외)
-- 댓글을 지우면 comment_id 연결(cascade)로 알림도 지워져요
-- ───────────────────────────────────────────
create or replace function public.notify_comment()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_artist uuid;
begin
  select t.artist_id into v_artist from public.tracks t where t.id = new.track_id;
  if v_artist is not null and v_artist <> new.user_id then
    insert into public.notifications (user_id, actor_id, kind, track_id, comment_id)
    values (v_artist, new.user_id, 'comment', new.track_id, new.id);
  end if;
  return new;
end;
$$;

create trigger comments_notify
  after insert on public.comments
  for each row execute function public.notify_comment();

-- 트리거 함수는 직접 부를 수 없게 막아요
revoke all on function public.notify_follow() from public, anon, authenticated;
revoke all on function public.notify_like() from public, anon, authenticated;
revoke all on function public.notify_comment() from public, anon, authenticated;
