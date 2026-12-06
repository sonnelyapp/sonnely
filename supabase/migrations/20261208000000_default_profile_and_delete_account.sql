-- 1) 처음 가입하면 기본 프로필로 시작
--    구글·카카오로 가입해도 실명과 프로필 사진을 가져오지 않아요.
--    이름은 핸들(user_xxxxxxxx)로 시작하고, 프로필 수정에서 바꿀 수 있어요.
--    이메일 가입은 가입할 때 직접 입력한 닉네임을 그대로 써요.
--    (이미 가입한 사람의 프로필은 바뀌지 않아요)

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_handle text := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
begin
  insert into public.profiles (id, handle, display_name, avatar_url)
  values (
    new.id,
    v_handle,
    case
      when new.raw_app_meta_data ->> 'provider' = 'email'
        then coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), v_handle)
      else v_handle
    end,
    null
  );
  return new;
end;
$$;

-- 2) 회원 탈퇴
--    계정을 지우면 프로필, 올린 곡, 좋아요, 댓글, 신고가 함께 지워져요 (테이블의 cascade 규칙).
--    다른 사람 곡에 남긴 재생 기록은 누구인지 알 수 없는 값으로 바꿔서
--    그 곡들의 루프 수는 그대로 남겨요.
--    음원·커버·프로필 사진 파일은 서버(앱)에서 이 함수를 부르기 전에 경로를 모아 두었다가 지워요.

create or replace function public.delete_my_account()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_anon text := 'deleted:' || gen_random_uuid()::text;
begin
  if v_user is null then
    raise exception 'login required' using errcode = '42501';
  end if;

  update public.play_events
     set listener_key = v_anon
   where listener_key = v_user::text;

  delete from auth.users where id = v_user;
end;
$$;

-- 로그인한 사람만, 자기 계정만 지울 수 있어요
revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;
