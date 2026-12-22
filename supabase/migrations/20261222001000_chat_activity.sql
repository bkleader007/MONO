create table mono_private.signal_limit (
 owner_id uuid primary key references public.profiles(id) on delete cascade,
 sent_at timestamptz not null
);
alter table mono_private.signal_limit enable row level security;
revoke all on mono_private.signal_limit from public,anon,authenticated;

create function public.mono_signal(peer uuid,mine uuid,theirs uuid,typing boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or not mono_private.active_session() or peer=me or typing is null
 or not exists(select from mono_private.links where state='connected' and
 ((sender=me and recipient=peer) or (recipient=me and sender=peer)))
 or not exists(select from mono_private.devices where owner_id=me and revision=mine)
 or not exists(select from mono_private.devices where owner_id=peer and revision=theirs)
 then return false; end if;
 insert into mono_private.signal_limit as s values(me,now())
 on conflict(owner_id) do update set sent_at=excluded.sent_at
 where s.sent_at<now()-interval '1 second';
 if not found then return false; end if;
 perform realtime.send(jsonb_build_object('peer',me,'revision',mine,'target',theirs,'typing',typing),'activity','mono:people:'||peer::text,true);
 return true;
end $$;
revoke all on function public.mono_signal(uuid,uuid,uuid,boolean) from public,anon;
grant execute on function public.mono_signal(uuid,uuid,uuid,boolean) to authenticated;
