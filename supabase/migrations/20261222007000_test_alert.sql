alter table mono_private.push_devices add column tested_at timestamptz;
create function public.mono_test_alert() returns text
language plpgsql security definer set search_path='' as $$
declare token text;
begin
 if not mono_private.active_session() then return null; end if;
 update mono_private.push_devices set tested_at=now()
 where sid=(auth.jwt()->>'session_id')::uuid and member=auth.uid()
 and (tested_at is null or tested_at<=now()-interval '60 seconds')
 returning sealed into token;
 return token;
end $$;
revoke all on function public.mono_test_alert() from public,anon;
grant execute on function public.mono_test_alert() to authenticated;
