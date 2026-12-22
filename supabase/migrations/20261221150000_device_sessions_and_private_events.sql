create function mono_private.active_session() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from auth.sessions s where s.user_id=auth.uid()
 and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now()))
$$;
revoke all on function mono_private.active_session() from public,anon;
grant execute on function mono_private.active_session() to authenticated;

create function public.mono_sessions()
returns table(started_at timestamptz, agent text, is_current boolean)
language sql stable security definer set search_path='' as $$
 select s.created_at,left(s.user_agent,400),s.id::text=auth.jwt()->>'session_id'
 from auth.sessions s where s.user_id=auth.uid() and mono_private.active_session()
 and (s.not_after is null or s.not_after>now()) order by 3 desc,1 desc
$$;
revoke all on function public.mono_sessions() from public,anon;
grant execute on function public.mono_sessions() to authenticated;

create policy session_required on public.profiles as restrictive for all to authenticated
 using ((select mono_private.active_session())) with check ((select mono_private.active_session()));

alter function public.mono_people() set schema mono_private;
alter function public.mono_connect(text,text) set schema mono_private;
revoke all on function mono_private.mono_people(),mono_private.mono_connect(text,text) from authenticated,anon,public;
create function public.mono_people() returns table(handle text,label text,relation text)
language sql stable security definer set search_path='' as $$
 select * from mono_private.mono_people() where mono_private.active_session()
$$;
create function public.mono_connect(handle text,action text) returns text
language sql security definer set search_path='' as $$
 select case when mono_private.active_session() then mono_private.mono_connect(handle,action) else 'invalid' end
$$;
revoke all on function public.mono_people(),public.mono_connect(text,text) from public,anon;
grant execute on function public.mono_people(),public.mono_connect(text,text) to authenticated;

create policy mono_own_signal on realtime.messages for select to authenticated
 using (extension='broadcast' and (select realtime.topic())='mono:people:'||(select auth.uid())::text and (select mono_private.active_session()));
create function mono_private.notify_people() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='links' then
   perform realtime.send('{}'::jsonb,'changed','mono:people:'||coalesce(new.sender,old.sender)::text,true);
   perform realtime.send('{}'::jsonb,'changed','mono:people:'||coalesce(new.recipient,old.recipient)::text,true);
 else
   perform realtime.send('{}'::jsonb,'changed','mono:people:'||coalesce(new.owner_id,old.owner_id)::text,true);
 end if;
 return null;
end $$;
revoke all on function mono_private.notify_people() from public,anon,authenticated;
create trigger links_changed after insert or update or delete on mono_private.links for each row execute function mono_private.notify_people();
create trigger blocks_changed after insert or delete on mono_private.blocks for each row execute function mono_private.notify_people();
