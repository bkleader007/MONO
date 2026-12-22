create schema mono_private;
revoke all on schema mono_private from public,anon,authenticated;
create table mono_private.links(
 sender uuid not null references public.profiles(id) on delete cascade,
 recipient uuid not null references public.profiles(id) on delete cascade,
 state text not null check(state in ('pending','connected')),
 check(sender<>recipient)
);
create unique index one_pair on mono_private.links(least(sender,recipient),greatest(sender,recipient));
create index incoming on mono_private.links(recipient);
create index outgoing on mono_private.links(sender);
create table mono_private.blocks(
 owner_id uuid references public.profiles(id) on delete cascade,
 peer uuid references public.profiles(id) on delete cascade,
 primary key(owner_id,peer),check(owner_id<>peer)
);
create table mono_private.request_limits(
 actor uuid primary key references public.profiles(id) on delete cascade,
 attempts timestamptz[] not null
);
alter table mono_private.links enable row level security;
alter table mono_private.blocks enable row level security;
alter table mono_private.request_limits enable row level security;
revoke all on all tables in schema mono_private from public,anon,authenticated;

create function public.mono_people()
returns table(handle text,label text,relation text)
language sql stable security definer set search_path='' as $$
 select p.username,p.display_name,
 case when l.state='connected' then 'connected' when l.sender=auth.uid() then 'sent' else 'received' end
 from mono_private.links l join public.profiles p on p.id=case when l.sender=auth.uid() then l.recipient else l.sender end
 where auth.uid() in (l.sender,l.recipient)
 union all
 select p.username,p.display_name,'blocked' from mono_private.blocks b join public.profiles p on p.id=b.peer where b.owner_id=auth.uid()
$$;

create function public.mono_connect(handle text,action text)
returns text language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 target uuid;
 recent timestamptz[];
begin
 if me is null or action is null or action not in ('request','accept','decline','cancel','remove','block','unblock') or handle is null or handle !~ '^[a-z][a-z0-9_]{2,23}$' then return 'invalid'; end if;
 select id into target from public.profiles where username=handle;
 perform id from public.profiles where id in (me,target) order by id for update;
 if not exists(select from public.profiles where id=me) then return 'invalid'; end if;
 if action='request' then
   select array(select t from mono_private.request_limits r,unnest(r.attempts) t where r.actor=me and t>now()-interval '1 hour') into recent;
   if cardinality(recent)>=10 then return 'limited'; end if;
   insert into mono_private.request_limits values(me,array_append(recent,now()))
    on conflict(actor) do update set attempts=excluded.attempts;
 end if;
 if target is null or me=target then return 'unavailable'; end if;
 if action='unblock' then
   delete from mono_private.blocks where owner_id=me and peer=target;
 elsif action='block' then
   delete from mono_private.links where (sender=me and recipient=target) or (sender=target and recipient=me);
   insert into mono_private.blocks values(me,target) on conflict do nothing;
 elsif exists(select from mono_private.blocks where (owner_id=me and peer=target) or (owner_id=target and peer=me)) then return 'unavailable';
 elsif action='request' then
   insert into mono_private.links values(me,target,'pending') on conflict do nothing;
 elsif action='accept' then
   update mono_private.links set state='connected' where sender=target and recipient=me and state='pending';
 elsif action='decline' then
   delete from mono_private.links where sender=target and recipient=me and state='pending';
 elsif action='cancel' then
   delete from mono_private.links where sender=me and recipient=target and state='pending';
 elsif action='remove' then
   delete from mono_private.links where state='connected' and ((sender=me and recipient=target) or (sender=target and recipient=me));
 end if;
 if not found then return 'unavailable'; end if;
 return 'ok';
end $$;
revoke all on function public.mono_people(),public.mono_connect(text,text) from public,anon;
grant execute on function public.mono_people(),public.mono_connect(text,text) to authenticated;
