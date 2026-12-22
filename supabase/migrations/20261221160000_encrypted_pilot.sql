create table mono_private.devices(
 owner_id uuid primary key references public.profiles on delete cascade,
 revision uuid not null default gen_random_uuid(),
 armor text not null check(octet_length(armor) between 100 and 8192 and armor like '-----BEGIN PGP PUBLIC KEY BLOCK-----%' and position('PRIVATE KEY' in armor)=0)
);
create table mono_private.envelopes(
 sender uuid references public.profiles on delete cascade,
 recipient uuid not null references public.profiles on delete cascade,
 client_id uuid, source_key uuid not null, target_key uuid not null,
 payload text not null check(length(payload) between 128 and 44000 and payload ~ '^[A-Za-z0-9+/]+=*$'),
 created_at timestamptz not null default clock_timestamp(),
 primary key(sender,client_id),check(sender<>recipient)
);
create index mono_outbox on mono_private.envelopes(sender,created_at desc);
create index mono_inbox on mono_private.envelopes(recipient,created_at desc);
alter table mono_private.devices enable row level security;
alter table mono_private.envelopes enable row level security;
revoke all on mono_private.devices,mono_private.envelopes from public,anon,authenticated;

create function public.mono_device(new_key text default null, previous uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); d mono_private.devices;
begin
 if not mono_private.active_session() then raise exception 'unavailable'; end if;
 perform id from public.profiles where id=me for update;
 if not found then raise exception 'profile required'; end if;
 select * into d from mono_private.devices where owner_id=me;
 if new_key is not null and new_key is distinct from d.armor then
  if previous is distinct from d.revision then raise exception 'device changed'; end if;
  insert into mono_private.devices(owner_id,armor) values(me,new_key)
   on conflict(owner_id) do update set armor=excluded.armor,revision=gen_random_uuid() returning * into d;
 end if;
 return jsonb_build_object('revision',d.revision,'armor',d.armor);
end $$;

create function public.mono_thread(handle text, mine uuid, theirs uuid default null, mid uuid default null, packet text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); peer uuid; device mono_private.devices; history jsonb;
begin
 if not mono_private.active_session() then raise exception 'unavailable'; end if;
 select id into peer from public.profiles where username=handle;
 if peer is null or peer=me then raise exception 'unavailable'; end if;
 if mid is not null then
  perform id from public.profiles where id in (me,peer) order by id for update;
 end if;
 if not exists(select from mono_private.links where state='connected' and
 ((sender=me and recipient=peer) or (recipient=me and sender=peer)))
 or not exists(select from mono_private.devices where owner_id=me and revision=mine)
 then raise exception 'unavailable'; end if;
 select * into device from mono_private.devices where owner_id=peer;
 if mid is not null then
  if device.revision is null or theirs is distinct from device.revision then raise exception 'device changed'; end if;
  if exists(select from mono_private.envelopes where sender=me and client_id=mid and recipient=peer and payload=packet and source_key=mine and target_key=theirs) then return 'true'; end if;
  if (select count(*) from mono_private.envelopes where sender=me and created_at>now()-interval '1 minute')>=60 then raise exception 'rate limit'; end if;
  insert into mono_private.envelopes(sender,recipient,client_id,source_key,target_key,payload) values(me,peer,mid,mine,theirs,packet);
  perform realtime.send('{}'::jsonb,'changed','mono:people:'||peer::text,true);
  return 'true';
 end if;
 select jsonb_agg(x order by x.created_at) into history from (
   select client_id,created_at,sender=me as own,payload from mono_private.envelopes
   where (sender=me and recipient=peer and source_key=mine and target_key=device.revision)
      or (sender=peer and recipient=me and source_key=device.revision and target_key=mine)
   order by created_at desc limit 50
 ) x;
 return jsonb_build_object('peer',peer,'revision',device.revision,'armor',device.armor,'rows',coalesce(history,'[]'));
end $$;
revoke all on function public.mono_device(text,uuid),public.mono_thread(text,uuid,uuid,uuid,text) from public,anon;
grant execute on function public.mono_device(text,uuid),public.mono_thread(text,uuid,uuid,uuid,text) to authenticated;
