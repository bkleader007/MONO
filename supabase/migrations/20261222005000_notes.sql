create table mono_private.notes(
 id uuid primary key default gen_random_uuid(),
 author uuid not null references public.profiles(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 280 and body ~ '[^[:space:]]'),
 created timestamptz not null default now(),
 expires timestamptz not null default now()+interval '24 hours'
);
create index note_author_time on mono_private.notes(author,created desc);
create index note_expiry on mono_private.notes(expires);
alter table mono_private.notes enable row level security;
revoke all on mono_private.notes from public,anon,authenticated;
alter table mono_private.standard_messages add column note_id uuid;
create function public.mono_notes() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'body',n.body,'ref',p.public_ref,
 'name',p.display_name,'handle',p.username,'own',n.author=auth.uid(),'expires',floor(extract(epoch from n.expires)*1000))
 order by n.created desc,n.id),'[]')
 from mono_private.notes n join public.profiles p on n.author=p.id
 where mono_private.active_session() and n.expires>now() and
 (n.author=auth.uid() or (exists(select from mono_private.links l where l.state='connected' and
 ((l.sender=auth.uid() and l.recipient=n.author) or (l.recipient=auth.uid() and l.sender=n.author)))
 and not exists(select from mono_private.blocks b where (b.owner_id=auth.uid() and b.peer=n.author)
 or (b.peer=auth.uid() and b.owner_id=n.author))))
$$;
create function public.mono_post_note(content text,request_id uuid) returns text
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid;
begin
 if me is null or not mono_private.active_session() or request_id is null or content is null
 or char_length(content)>280 or content !~ '[^[:space:]]' then return 'invalid'; end if;
 perform id from public.profiles where id=me for update;
 if exists(select from mono_private.notes where id=request_id and author=me and body=content) then return 'ok'; end if;
 if (select count(*) from mono_private.notes where author=me and created>now()-interval '1 hour')>=5 then return 'limited'; end if;
 insert into mono_private.notes(id,author,body) values(request_id,me,content);
 for target in select case when sender=me then recipient else sender end from mono_private.links
 where me in (sender,recipient) and state='connected' union select me loop
 perform realtime.send('{}'::jsonb,'changed','mono:people:'||target::text,true);
 end loop;
 return 'ok';
end $$;
revoke all on function public.mono_notes(),public.mono_post_note(text,uuid) from public,anon;
grant execute on function public.mono_notes(),public.mono_post_note(text,uuid) to authenticated;
create or replace function public.mono_chat(ref uuid,op text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid; room uuid; item uuid; parent uuid; mark text; changed int; mid_arg uuid; note_arg uuid;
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
  note_arg:=(args->>'note')::uuid;
  if note_arg is not null and (args->>'reply' is not null or not exists(
    select from mono_private.notes where id=note_arg and author=target and expires>now())) then return null; end if;
  parent:=(args->>'reply')::uuid; mid_arg:=(args->>'mid')::uuid;
  if mid_arg is null or (parent is not null and not exists(select from mono_private.standard_messages m
    where m.thread_ref=room and m.rid=parent)) then return null; end if;
  if exists(select from mono_private.standard_messages m where m.sender=me and m.mid=mid_arg and (m.reply is distinct from parent or m.note_id is distinct from note_arg)) then return null; end if;
  if public.mono_standard(ref,mid_arg,args->>'body') is null then return null; end if;
  if parent is not null or note_arg is not null then update mono_private.standard_messages set reply=parent,note_id=note_arg where sender=me and mid=mid_arg; end if;
 elsif op is distinct from 'read' then return null;
 end if;
 return (select coalesce(jsonb_agg(x order by x.sent_at),'[]') from (
  select m.rid,m.mid,m.sender=me as own,m.body,m.sent_at,m.delivered,m.seen,
  case when m.sender=me then m.sender_mark else m.recipient_mark end as mine,
  case when m.sender=me then m.recipient_mark else m.sender_mark end as theirs,
  case when m.note_id is not null then jsonb_build_object('rid',m.note_id,'note',true,'own',m.sender<>me,
    'body',n.body,'expires',floor(extract(epoch from n.expires)*1000))
  when p.rid is not null then jsonb_build_object('rid',p.rid,'body',p.body,'own',p.sender=me) end as quote
  from mono_private.standard_messages m left join mono_private.standard_messages p on p.thread_ref=room and p.rid=m.reply
  left join mono_private.notes n on n.id=m.note_id and n.expires>now()
  where m.thread_ref=room and (args->>'before' is null or m.sent_at<(select v.sent_at from mono_private.standard_messages v where v.thread_ref=room and v.rid=(args->>'before')::uuid)) order by m.sent_at desc limit 50
 ) x);
end $$;

create extension if not exists pg_cron;
select cron.schedule('mono-expire-notes','* * * * *',$job$delete from mono_private.notes where expires<=now()$job$);
