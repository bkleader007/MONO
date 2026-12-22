alter table public.profiles add column discoverable boolean not null default false;
grant update(discoverable) on public.profiles to authenticated;
create function public.mono_profile(handle text)
returns table(username text,display_name text,status_tag text)
language sql stable security definer set search_path='' as $$
 select p.username,p.display_name,p.status_tag from public.profiles p
 where p.username=handle and mono_private.active_session() and auth.uid() is not null
 and (p.discoverable or p.id=auth.uid() or exists (
 select from mono_private.links l where l.state='connected' and
 ((l.sender=auth.uid() and l.recipient=p.id) or (l.recipient=auth.uid() and l.sender=p.id))))
 and not exists(select from mono_private.blocks b where
 (b.owner_id=auth.uid() and b.peer=p.id) or (b.peer=auth.uid() and b.owner_id=p.id))
$$;
revoke all on function public.mono_profile(text) from public,anon;
grant execute on function public.mono_profile(text) to authenticated;
