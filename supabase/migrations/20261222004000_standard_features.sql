alter table public.profiles
 add column bio text not null default '' check(length(bio)<=160),
 add column portrait text check(length(portrait)<=40000 and portrait ~ '^/9j/[A-Za-z0-9+/]*={0,2}$');
grant update(bio,portrait) on public.profiles to authenticated;
alter table mono_private.standard_messages
 add column rid uuid not null default gen_random_uuid() unique,
 add column reply uuid,
 add column delivered timestamptz,
 add column seen timestamptz,
 add column sender_mark text,
 add column recipient_mark text;
create index standard_unread on mono_private.standard_messages(thread_ref,sender) where seen is null;

create table mono_private.availability(
 member uuid primary key references public.profiles(id) on delete cascade,
 pulse timestamptz, typing timestamptz, reacted timestamptz
);
alter table mono_private.availability enable row level security;
revoke all on mono_private.availability from public,anon,authenticated;

create function public.mono_identity(ref uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select to_jsonb(c)||jsonb_build_object('bio',p.bio,'portrait',p.portrait)
 from public.mono_card(ref) c join public.profiles p using(public_ref)
$$;

create function public.mono_inbox() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('handle',p.username,'label',p.display_name,
 'ref',p.public_ref,'portrait',p.portrait,'preview',last.body,'mine',last.sender=auth.uid(),
 'stamp',last.sent_at,'unread',(select count(*) from mono_private.standard_messages u
 where u.thread_ref=l.thread_ref and u.sender=p.id and u.seen is null))
 order by last.sent_at desc nulls last,p.username),'[]')
 from mono_private.links l join public.profiles p on
 p.id=case when l.sender=auth.uid() then l.recipient else l.sender end
 left join lateral (select body,sender,sent_at from mono_private.standard_messages m
 where m.thread_ref=l.thread_ref order by sent_at desc limit 1) last on true
 where mono_private.active_session() and auth.uid() in (l.sender,l.recipient) and l.state='connected'
 and not exists(select from mono_private.blocks b where (b.owner_id=auth.uid() and b.peer=p.id)
 or (b.owner_id=p.id and b.peer=auth.uid()))
$$;

create function public.mono_pulse() returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or not mono_private.active_session() then return null; end if;
 insert into mono_private.availability as a(member,pulse) values(me,now())
 on conflict(member) do update set pulse=now() where a.pulse is null or a.pulse<now()-interval '5 seconds';
 return (select coalesce(jsonb_agg(p.public_ref),'[]') from mono_private.links l
 join public.profiles p on p.id=case when l.sender=me then l.recipient else l.sender end
 join mono_private.availability a on a.member=p.id
 where me in (l.sender,l.recipient) and l.state='connected' and a.pulse>now()-interval '32 seconds'
 and not exists(select from mono_private.blocks b where (b.owner_id=me and b.peer=p.id)
 or (b.owner_id=p.id and b.peer=me)));
end $$;

create function public.mono_chat(ref uuid,op text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid; room uuid; item uuid; parent uuid; mark text; changed int; mid_arg uuid;
begin
 if me is null or not mono_private.active_session() or length(args::text)>12000 then return null; end if;
 select id into target from public.profiles where public_ref=ref;
 if target is null or target=me then return null; end if;
 if op='send' then perform id from public.profiles where id in (me,target) order by id for update; end if;
 select l.thread_ref into room from mono_private.links l where l.state='connected' and
 ((l.sender=me and l.recipient=target) or (l.sender=target and l.recipient=me)) for share;
 if room is null or exists(select from mono_private.blocks b where (b.owner_id=me and b.peer=target)
 or (b.owner_id=target and b.peer=me)) then return null; end if;
 if op='typing' then
  insert into mono_private.availability as a(member,typing) values(me,now())
  on conflict(member) do update set typing=now() where a.typing is null or a.typing<now()-interval '1 second';
  if found then perform realtime.send(jsonb_build_object('ref',(select public_ref from public.profiles where id=me)),
   'composing','mono:people:'||target::text,true); end if;
  return 'true';
 elsif op='ack' then
  update mono_private.standard_messages m set delivered=coalesce(m.delivered,now()),
   seen=case when (args->'seen') ? m.rid::text then now() else m.seen end
   where m.thread_ref=room and m.sender=target and m.seen is null and
   ((m.delivered is null and (args->'loaded') ? m.rid::text) or (args->'seen') ? m.rid::text);
  get diagnostics changed=row_count;
  if changed>0 then
   perform realtime.send('{}'::jsonb,'changed','mono:people:'||target::text,true);
   perform realtime.send('{}'::jsonb,'changed','mono:people:'||me::text,true);
  end if;
  return 'true';
 elsif op='react' then
  item:=(args->>'id')::uuid; mark:=args->>'mark';
  if mark is null or mark not in ('','heart','laugh','like','wow','sad') then return null; end if;
  insert into mono_private.availability as a(member,reacted) values(me,clock_timestamp())
   on conflict(member) do update set reacted=clock_timestamp() where a.reacted is null or a.reacted<clock_timestamp()-interval '250 milliseconds';
  if not found then return null; end if;
  update mono_private.standard_messages m set
   sender_mark=case when m.sender=me then nullif(mark,'') else sender_mark end,
   recipient_mark=case when m.sender=target then nullif(mark,'') else recipient_mark end
   where m.thread_ref=room and m.rid=item;
  if not found then return null; end if;
  perform realtime.send('{}'::jsonb,'changed','mono:people:'||target::text,true);
 elsif op='send' then
  parent:=(args->>'reply')::uuid; mid_arg:=(args->>'mid')::uuid;
  if mid_arg is null or (parent is not null and not exists(select from mono_private.standard_messages m
    where m.thread_ref=room and m.rid=parent)) then return null; end if;
  if exists(select from mono_private.standard_messages m where m.sender=me and m.mid=mid_arg and m.reply is distinct from parent) then return null; end if;
  if public.mono_standard(ref,mid_arg,args->>'body') is null then return null; end if;
  if parent is not null then update mono_private.standard_messages set reply=parent where sender=me and mid=mid_arg; end if;
 elsif op is distinct from 'read' then return null;
 end if;
 return (select coalesce(jsonb_agg(x order by x.sent_at),'[]') from (
  select m.rid,m.mid,m.sender=me as own,m.body,m.sent_at,m.delivered,m.seen,
  case when m.sender=me then m.sender_mark else m.recipient_mark end as mine,
  case when m.sender=me then m.recipient_mark else m.sender_mark end as theirs,
  case when p.rid is not null then jsonb_build_object('rid',p.rid,'body',p.body,'own',p.sender=me) end as quote
  from mono_private.standard_messages m left join mono_private.standard_messages p on p.thread_ref=room and p.rid=m.reply
  where m.thread_ref=room and (args->>'before' is null or m.sent_at<(select v.sent_at from mono_private.standard_messages v where v.thread_ref=room and v.rid=(args->>'before')::uuid)) order by m.sent_at desc limit 50
 ) x);
end $$;
revoke all on function public.mono_inbox(),public.mono_identity(uuid),public.mono_chat(uuid,text,jsonb),public.mono_pulse() from public,anon;
grant execute on function public.mono_inbox(),public.mono_identity(uuid),public.mono_chat(uuid,text,jsonb),public.mono_pulse() to authenticated;
