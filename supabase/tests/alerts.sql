begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); r uuid; ar uuid; m uuid:=gen_random_uuid(); prior bigint; x uuid; d jsonb;
begin
 insert into auth.users(id) values(a),(b),(c);
 insert into public.profiles(id,username,display_name) values(a,'mono_check_a','A'),(b,'mono_check_b','B'),(c,'mono_check_c','C');
 insert into auth.sessions(id,user_id,created_at) values(a,a,now()),(b,b,now()),(c,c,now());
 select public_ref into r from public.profiles where id=b;
 select public_ref into ar from public.profiles where id=a;
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',a)::text,true);
 if public.mono_connect('mono_check_b','request')<>'ok' or public.mono_standard(r) is not null then raise exception 'pending'; end if;
perform set_config('request.jwt.claim.sub',b::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',b,'session_id',b)::text,true);
 if public.mono_connect('mono_check_a','accept')<>'ok' then raise exception 'accept'; end if;
 if not exists(select from public.mono_directory() where ref=ar) or not exists(select from public.mono_card(ar)) then raise exception 'card'; end if;

 if (public.mono_alerts('enable',repeat('z',60))->>'enabled') is distinct from 'true' then raise exception 'enable';end if;
 if public.mono_test_alert() is distinct from repeat('z',60) then raise exception 'test push';end if;
 if public.mono_test_alert() is not null then raise exception 'limit';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',a)::text,true);
 if public.mono_dispatch(r,m)<>'[]' then raise exception 'unknown';end if;
 perform public.mono_standard(r,m,'hello');
 if jsonb_array_length(public.mono_dispatch(r,m)) is distinct from 1 then raise exception 'dispatch';end if;
 if public.mono_dispatch(r,m)<>'[]' then raise exception 'repeat';end if;
 reset role;
 delete from auth.sessions where id=b;
 if exists(select from mono_private.push_devices where sid=b) then raise exception 'logout';end if;
end $$;
rollback;
