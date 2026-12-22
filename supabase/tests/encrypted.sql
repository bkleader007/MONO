begin;
do $$
declare ka uuid; kb uuid; ident uuid:=gen_random_uuid(); pub text:='-----BEGIN PGP PUBLIC KEY BLOCK-----'||repeat('x',150); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(a),(b),(c);
 insert into public.profiles(id,username,display_name) values(a,'test_a','A'),(b,'test_b','B'),(c,'test_c','C');
 insert into auth.sessions(id,user_id,created_at) values(a,a,now()),(b,b,now()),(c,c,now());
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if exists(select from public.mono_people()) or public.mono_connect('test_b','request')<>'invalid' then raise exception 'missing session';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',a)::text,true);
 if (select count(*) from public.mono_sessions())<>1 then raise exception 'sessions';end if;
 ka:=(public.mono_device(pub)->>'revision')::uuid;
 if public.mono_connect('test_b','request') <> 'ok' then raise exception 'request'; end if;
 if public.mono_connect('test_b','accept') <> 'unavailable' then raise exception 'self approval'; end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',c,'session_id',c)::text,true);
 if (select count(*) from public.mono_sessions())<>1 then raise exception 'sessions';end if;
 if exists(select from public.mono_people()) or (select count(*) from public.profiles)<>1 then raise exception 'privacy'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',b,'session_id',b)::text,true);
 if (select count(*) from public.mono_sessions())<>1 then raise exception 'sessions';end if;
 if public.mono_connect('test_a','accept') <> 'ok' then raise exception 'accept'; end if;
 if not exists(select from public.mono_people() where relation='connected') then raise exception 'list'; end if;
 kb:=(public.mono_device(pub||'b')->>'revision')::uuid;
 perform public.mono_thread('test_a',kb,ka,ident,repeat('a',200));
 perform public.mono_thread('test_a',kb,ka,ident,repeat('a',200));
 if jsonb_array_length(public.mono_thread('test_a',kb)->'rows')<>1 then raise exception 'duplicate';end if;
 ka:=(public.mono_device(pub||'changed',kb)->>'revision')::uuid;
 begin
 perform public.mono_thread('test_a',kb);
 raise exception 'old key allowed';
 exception when raise_exception then if sqlerrm<>'unavailable' then raise;end if;end;
 if public.mono_connect('test_a','block') <> 'ok' then raise exception 'block'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',a)::text,true);
 if (select count(*) from public.mono_sessions())<>1 then raise exception 'sessions';end if;
 if public.mono_connect('test_b','request') <> 'unavailable' or exists(select from public.mono_people()) then raise exception 'blocked'; end if;
 begin
 perform public.mono_thread('test_b',(public.mono_device()->>'revision')::uuid);
 raise exception 'blocked read';
 exception when raise_exception then if sqlerrm<>'unavailable' then raise;end if;end;
 for i in 1..8 loop perform public.mono_connect('test_c','request'); end loop;
 if public.mono_connect('test_c','request') <> 'limited' then raise exception 'limit'; end if;
 reset role;
end $$;

rollback;
