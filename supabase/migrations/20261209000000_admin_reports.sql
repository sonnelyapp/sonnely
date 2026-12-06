-- 신고 관리 (운영자 전용)
-- 운영자 목록 테이블을 두고, 신고 목록 보기·처리는 운영자만 부를 수 있는 함수로만 해요.
-- 브라우저에서 이 테이블들을 직접 읽거나 고칠 수는 없어요.

-- 1) 운영자 목록. 정책이 없어서 API로는 아무도 못 읽고 못 써요 (SQL Editor에서만 추가)
create table public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

-- 2) 신고 처리 기록: 처리하면 대기 목록에서 빠져요
alter table public.reports
  add column resolved_at timestamptz,
  add column resolution text check (resolution in ('hidden', 'dismissed'));

create index reports_pending_idx on public.reports (track_id) where resolved_at is null;

-- 신고하는 사람은 처리 칸을 채울 수 없게, 쓸 수 있는 칸을 제한해요
revoke insert on public.reports from anon, authenticated;
grant insert (track_id, reporter_id, reason, detail) on public.reports to authenticated;

-- 3) 지금 로그인한 사람이 운영자인지
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- 운영자는 숨겨진 곡도 열어서 들어볼 수 있어요 (신고 내용 확인용)
-- 로그인한 사람에게만 적용해요 (비로그인은 is_admin을 부를 권한이 없어요)
create policy "admins see all tracks" on public.tracks
  for select to authenticated using ((select public.is_admin()));

-- 4) 신고 목록: 처리 안 된 신고가 있는 곡 + 숨김 중인 곡
create or replace function public.admin_report_queue()
returns table (
  track_id uuid,
  title text,
  artist_handle text,
  artist_name text,
  is_hidden boolean,
  uploaded_at timestamptz,
  pending_count bigint,
  total_count bigint,
  last_reported_at timestamptz,
  reports jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  return query
  select
    t.id,
    t.title,
    p.handle,
    p.display_name,
    t.is_hidden,
    t.created_at,
    count(r.id) filter (where r.resolved_at is null),
    count(r.id),
    max(r.created_at),
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'reason', r.reason,
          'detail', r.detail,
          'created_at', r.created_at,
          'resolution', r.resolution
        )
        order by r.created_at desc
      ) filter (where r.id is not null),
      '[]'::jsonb
    )
  from public.tracks t
  join public.profiles p on p.id = t.artist_id
  left join public.reports r on r.track_id = t.id
  where t.is_hidden
     or exists (
       select 1 from public.reports r2
        where r2.track_id = t.id and r2.resolved_at is null
     )
  group by t.id, p.handle, p.display_name
  order by count(r.id) filter (where r.resolved_at is null) desc, max(r.created_at) desc nulls last;
end;
$$;

-- 5) 곡 처리: hide(숨기기) / dismiss(문제 없음) / restore(다시 공개)
create or replace function public.admin_moderate_track(p_track_id uuid, p_action text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  if p_action = 'hide' then
    update public.tracks set is_hidden = true where id = p_track_id;
    update public.reports set resolved_at = now(), resolution = 'hidden'
     where track_id = p_track_id and resolved_at is null;
  elsif p_action = 'dismiss' then
    update public.reports set resolved_at = now(), resolution = 'dismissed'
     where track_id = p_track_id and resolved_at is null;
  elsif p_action = 'restore' then
    update public.tracks set is_hidden = false where id = p_track_id;
  else
    raise exception 'unknown action %', p_action using errcode = '22023';
  end if;
end;
$$;

-- 로그인한 사람만 부를 수 있고, 함수 안에서 운영자인지 한 번 더 확인해요
revoke all on function public.is_admin() from public, anon;
revoke all on function public.admin_report_queue() from public, anon;
revoke all on function public.admin_moderate_track(uuid, text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_report_queue() to authenticated;
grant execute on function public.admin_moderate_track(uuid, text) to authenticated;

-- 6) 운영자 지정 (본인 핸들로 바꿔서 한 번 실행)
-- insert into public.admins (user_id)
--   select id from public.profiles where handle = '내 핸들';
