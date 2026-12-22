alter table public.profiles add column public_ref uuid not null default gen_random_uuid() unique;
alter table mono_private.links add column thread_ref uuid not null default gen_random_uuid() unique;
create table mono_private.standard_messages(
 thread_ref uuid not null,
 sender uuid not null references public.profiles(id) on delete cascade,
 mid uuid not null,
 body text not null check(char_length(trim(body)) between 1 and 1500),
 sent_at timestamptz not null default clock_timestamp(),
 primary key(sender,mid)
);
create index standard_history on mono_private.standard_messages(thread_ref,sent_at desc);
create index standard_rate on mono_private.standard_messages(sender,sent_at desc);
alter table mono_private.standard_messages enable row level security;
revoke all on mono_private.standard_messages from public,authenticated,anon;

create function public.mono_directory()
returns table(handle text,label text,relation text,ref uuid)
language sql stable security definer set search_path='' as $$
 select m.handle,m.label,m.relation,p.public_ref from public.mono_people() m
 join public.profiles p on p.username=m.handle
 where mono_private.active_session()
$$;
create function public.mono_card(ref uuid default null,lookup text default null)
returns table(username text,display_name text,status_tag text,public_ref uuid)
language sql stable security definer set search_path='' as $$
 select p.username,p.display_name,p.status_tag,p.public_ref from public.profiles p
 where ((ref is not null and p.public_ref=ref) or (ref is null and p.username=lookup))
 and exists(select from public.mono_profile(p.username))
$$;

create function public.mono_standard(ref uuid,mid uuid default null,body text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid; room uuid; history jsonb;
begin
 if me is null or not mono_private.active_session() then return null; end if;
 select id into target from public.profiles where public_ref=ref;
 if target is null or target=me then return null; end if;
 perform id from public.profiles where id in (me,target) order by id for update;
 select l.thread_ref into room from mono_private.links l where l.state='connected'
 and ((l.sender=me and l.recipient=target) or (l.sender=target and l.recipient=me)) for share;
 if room is null or exists(select from mono_private.blocks b where
 (b.owner_id=me and b.peer=target) or (b.owner_id=target and b.peer=me)) then return null; end if;
 if mid is not null then
  if body is null or body !~ '[^[:space:]]' or length(body)>1500 then return null; end if;
  if (select count(*) from mono_private.standard_messages s where s.sender=me and s.sent_at>now()-interval '1 minute')>=60 then return null; end if;
  insert into mono_private.standard_messages(thread_ref,sender,mid,body) values(room,me,mid,body)
   on conflict do nothing;
  if found then
   perform realtime.send('{}'::jsonb,'changed','mono:people:'||target::text,true);
  elsif not exists(select from mono_private.standard_messages s where s.sender=me and s.mid=mono_standard.mid and s.body=mono_standard.body and s.thread_ref=room) then return null;
  end if;
 end if;
 select coalesce(jsonb_agg(x order by x.sent_at),'[]') into history from (
  select s.mid,s.sender=me as own,s.body,s.sent_at from mono_private.standard_messages s
  where s.thread_ref=room order by s.sent_at desc limit 50
 ) x;
 return history;
end $$;
revoke all on function public.mono_directory(),public.mono_card(uuid,text),public.mono_standard(uuid,uuid,text) from public,anon;
grant execute on function public.mono_directory(),public.mono_card(uuid,text),public.mono_standard(uuid,uuid,text) to authenticated;
