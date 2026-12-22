create table mono_private.push_devices(
 sid uuid primary key references auth.sessions(id) on delete cascade,
 member uuid not null references public.profiles(id) on delete cascade,
 sealed text not null check(length(sealed) between 48 and 4200),
 quiet boolean not null default false,
 changed timestamptz not null default now()
);
create index mono_push_member on mono_private.push_devices(member);
alter table mono_private.push_devices enable row level security;
revoke all on mono_private.push_devices from public,anon,authenticated;
alter table mono_private.standard_messages add column push_checked boolean not null default false;

create function public.mono_alerts(action text,token text default null,muted boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); device uuid:=(auth.jwt()->>'session_id')::uuid;
begin
 if me is null or not mono_private.active_session() then return null; end if;
 if action='enable' then
  insert into mono_private.push_devices(sid,member,sealed,quiet) values(device,me,token,muted)
  on conflict(sid) do update set sealed=excluded.sealed,quiet=excluded.quiet,changed=now();
 elsif action='disable' then
  delete from mono_private.push_devices where sid=device and member=me;
 elsif action is distinct from 'status' then return null;
 end if;
 return coalesce((select jsonb_build_object('enabled',true,'quiet',quiet) from mono_private.push_devices
 where sid=device and member=me),'{"enabled":false,"quiet":false}'::jsonb);
end $$;

create function public.mono_dispatch(ref uuid,message_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid; room uuid;
begin
 if me is null or not mono_private.active_session() then return '[]'; end if;
 select id into target from public.profiles where public_ref=ref;
 select thread_ref into room from mono_private.links where state='connected' and
 ((sender=me and recipient=target) or (sender=target and recipient=me)) for share;
 if room is null or exists(select from mono_private.blocks where (owner_id=me and peer=target) or (owner_id=target and peer=me)) then return '[]'; end if;
 update mono_private.standard_messages set push_checked=true where sender=me and mid=message_id
 and thread_ref=room and not push_checked and seen is null and sent_at>now()-interval '60 seconds';
 if not found then return '[]'; end if;
 return (select coalesce(jsonb_agg(x.sealed),'[]') from (
 select d.sealed from mono_private.push_devices d join auth.sessions s on s.id=d.sid and s.user_id=d.member
 where d.member=target and (s.not_after is null or s.not_after>now())
 and (not d.quiet or extract(hour from now() at time zone 'Asia/Dhaka') between 7 and 21)
 order by d.changed desc limit 10) x);
end $$;
revoke all on function public.mono_alerts(text,text,boolean),public.mono_dispatch(uuid,uuid) from public,anon;
grant execute on function public.mono_alerts(text,text,boolean),public.mono_dispatch(uuid,uuid) to authenticated;
