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

 if public.mono_post_note(repeat('x',281),m)<>'invalid' then raise exception 'length';end if;
 for i in 1..6 loop
  if public.mono_post_note('hello',m)<>'ok' then raise exception 'retry';end if;
 end loop;
 for i in 1..4 loop perform public.mono_post_note('hello',gen_random_uuid()); end loop;
 if public.mono_post_note('six',gen_random_uuid())<>'limited' then raise exception 'rate';end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',c,'session_id',c)::text,true);
 if jsonb_array_length(public.mono_notes())<>0 then raise exception 'visibility';end if;
perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',a)::text,true);
 if jsonb_array_length(public.mono_notes())<>5 then raise exception 'visibility';end if;
 if public.mono_chat(r,'send',jsonb_build_object('mid',gen_random_uuid(),'body','test','note',m))->0->'quote'->>'body' is distinct from 'hello' then raise exception 'quote';end if;
 reset role;
 update mono_private.notes set expires=now() where id=m;
 set local role authenticated;
 if jsonb_array_length(public.mono_notes())<>4 or public.mono_chat(r,'read')->0->'quote'->>'body' is not null
 or public.mono_chat(r,'send',jsonb_build_object('mid',gen_random_uuid(),'body','test','note',m)) is not null then raise exception 'expiry';end if;
 perform public.mono_connect('mono_check_b','block');
 if jsonb_array_length(public.mono_notes())<>0 then raise exception 'blocked';end if;
end $$;
rollback;
