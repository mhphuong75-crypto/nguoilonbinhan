begin;
update nlba_marketing_private.runtime_config set mode='production' where singleton;
-- Transaction-only fixtures; no live campaign approval, provider call or persistent role change.
insert into public.marketing_briefs(id,created_by,raw_brief) values('aaaaaaaa-0000-4000-8000-000000000001','698aa1a6-85a5-486d-a59b-d9d5d8293efc','TEST workflow disposable rollback only');
insert into public.marketing_ai_roles values('698aa1a6-85a5-486d-a59b-d9d5d8293efc','budget');
do $$begin
 if (select count(*) from public.marketing_ai_runs where brief_id='aaaaaaaa-0000-4000-8000-000000000001')<>1 then raise exception 'outbox failed';end if;
 if has_function_privilege('anon','public.marketing_ai_claim()','execute') or has_function_privilege('authenticated','public.marketing_ai_finish(uuid,uuid,jsonb,text,boolean,boolean)','execute') then raise exception 'worker RPC exposed';end if;
 if has_table_privilege('authenticated','public.marketing_ai_roles','insert') then raise exception 'role assignment exposed';end if;
end$$;
-- Same step idempotency.
select nlba_marketing_private.enqueue(id,'a_review') from public.marketing_ai_runs where brief_id='aaaaaaaa-0000-4000-8000-000000000001';
update public.marketing_ai_jobs set available_at=now() where run_id in(select id from public.marketing_ai_runs where brief_id='aaaaaaaa-0000-4000-8000-000000000001');
set local role service_role;
do $$declare c jsonb; begin
 c=public.marketing_ai_claim();
 if c->'job'->>'step'<>'a_review' then raise exception 'claim failed';end if;
 if public.marketing_ai_claim() is not null then raise exception 'double claim';end if;
 if public.marketing_ai_finish((c->'job'->>'id')::uuid,gen_random_uuid(),'{}') then raise exception 'wrong lease accepted';end if;
 if not public.marketing_ai_finish((c->'job'->>'id')::uuid,(c->'job'->>'lease_token')::uuid,'{"summary":"test A"}') then raise exception 'valid finish failed';end if;
 if public.marketing_ai_finish((c->'job'->>'id')::uuid,(c->'job'->>'lease_token')::uuid,'{}') then raise exception 'duplicate completion';end if;
end$$;
reset role;
-- Fixture represents a preapproved brief; fake media stays within this rollback.
update public.marketing_briefs set status='waiting_connections',approved_by='0f65c28e-ac91-4ce0-b87d-1f32a1a29c75',approved_at=now(),media_files='[{"path":"photo","type":"image/jpeg","consent":true}]' where id='aaaaaaaa-0000-4000-8000-000000000001';
set local role service_role;
do $$declare c jsonb;begin
 c=public.marketing_ai_claim();
 if c->'job'->>'step'<>'b_direction' then raise exception 'approval did not queue B';end if;
 perform public.marketing_ai_finish((c->'job'->>'id')::uuid,(c->'job'->>'lease_token')::uuid,'{"summary":"test B","posters":[{"source_path":"photo"},{"source_path":"photo"}],"video":{"source_paths":["photo"]}}');
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"698aa1a6-85a5-486d-a59b-d9d5d8293efc","role":"authenticated","email":"hiendo@meschool.vn"}',true);
do $$declare r public.marketing_ai_runs; denied boolean=false;begin
 select * into r from public.marketing_ai_runs where brief_id='aaaaaaaa-0000-4000-8000-000000000001';
 begin perform public.marketing_ai_decide(r.id,r.version,'direction','');exception when others then denied=true;end;
 if not denied then raise exception 'quality user approved direction';end if;
end$$;
reset role;
update public.marketing_ai_runs set outputs=jsonb_set(outputs,'{b_direction,production_spec_verified}','false') where brief_id='aaaaaaaa-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"0f65c28e-ac91-4ce0-b87d-1f32a1a29c75","role":"authenticated","email":"anvu@meschool.vn"}',true);
do $$declare r public.marketing_ai_runs;denied boolean=false;begin
 select * into r from public.marketing_ai_runs where brief_id='aaaaaaaa-0000-4000-8000-000000000001';
 begin perform public.marketing_ai_decide(r.id,r.version,'direction','');exception when others then denied=true;end;
 if not denied then raise exception 'metadata-only B0 approved';end if;
end$$;
reset role;
update public.marketing_ai_runs set outputs=outputs #- '{b_direction,production_spec_verified}' where brief_id='aaaaaaaa-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"0f65c28e-ac91-4ce0-b87d-1f32a1a29c75","role":"authenticated","email":"anvu@meschool.vn"}',true);
do $$declare r public.marketing_ai_runs;denied boolean=false;begin
 select * into r from public.marketing_ai_runs where brief_id='aaaaaaaa-0000-4000-8000-000000000001';
 perform public.marketing_ai_decide(r.id,r.version,'direction','Đã đối chiếu tư liệu');
 begin perform public.marketing_ai_decide(r.id,r.version,'direction','');exception when others then denied=true;end;
 if not denied then raise exception 'duplicate decision accepted';end if;
 denied=false;select * into r from public.marketing_ai_runs where id=r.id;
 begin perform public.marketing_ai_decide(r.id,r.version,'product','');exception when others then denied=true;end;
 if not denied then raise exception 'product skipped quality';end if;
end$$;
select set_config('request.jwt.claims','{"sub":"698aa1a6-85a5-486d-a59b-d9d5d8293efc","role":"authenticated","email":"hiendo@meschool.vn"}',true);
do $$declare r public.marketing_ai_runs;denied boolean=false;begin
 select * into r from public.marketing_ai_runs where brief_id='aaaaaaaa-0000-4000-8000-000000000001';
 begin perform public.marketing_ai_decide(r.id,r.version,'production_budget','');exception when others then denied=true;end;
 if not denied then raise exception 'missing spending note accepted';end if;
 perform public.marketing_ai_decide(r.id,r.version,'production_budget','Sandbox only, 3 renders');
end$$;
reset role;
set local role service_role;
do $$declare c jsonb;begin
 c=public.marketing_ai_claim();
 if c->'job'->>'step'<>'b_produce' then raise exception 'budget failed to queue render';end if;
 -- Stale result is rejected after a revision change.
 update public.marketing_briefs set revision=revision+1,raw_brief='TEST revised, old work must be cancelled' where id='aaaaaaaa-0000-4000-8000-000000000001';
 if public.marketing_ai_finish((c->'job'->>'id')::uuid,(c->'job'->>'lease_token')::uuid,'{"artifacts":[]}') then raise exception 'stale output accepted';end if;
 if not exists(select 1 from public.marketing_ai_runs where brief_id='aaaaaaaa-0000-4000-8000-000000000001' and source_revision=1 and stage='cancelled') then raise exception 'revision not cancelled';end if;
end$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f1cdc720-8f10-4e3d-9f0a-f12c4d306125","role":"authenticated","email":"anhduc@meschool.vn","user_metadata":{"role":"budget"}}',true);
do $$begin
 if exists(select 1 from public.marketing_ai_my_roles() where role='budget') then raise exception 'spoofed email or metadata granted budget';end if;
 if exists(select 1 from public.marketing_briefs where id='aaaaaaaa-0000-4000-8000-000000000001') then raise exception 'unrelated user read private brief';end if;
end$$;
reset role;
update nlba_marketing_private.runtime_config set mode='sandbox' where singleton;
insert into public.marketing_briefs(id,created_by,raw_brief,media_files) values('aaaaaaaa-0000-4000-8000-000000000002','698aa1a6-85a5-486d-a59b-d9d5d8293efc','TEST sandbox free render, disposable rollback only','[{"path":"video","type":"video/mp4","consent":true}]');
update public.marketing_ai_runs set stage='awaiting_direction',outputs='{"b_direction":{"production_spec_verified":true,"posters":[{"source_path":"video","source_time":0},{"source_path":"video","source_time":0}],"video":{"source_paths":["video"]}}}' where brief_id='aaaaaaaa-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"0f65c28e-ac91-4ce0-b87d-1f32a1a29c75","role":"authenticated","email":"anvu@meschool.vn"}',true);
do $$declare r public.marketing_ai_runs;begin
 select * into r from public.marketing_ai_runs where brief_id='aaaaaaaa-0000-4000-8000-000000000002';
 perform public.marketing_ai_decide(r.id,r.version,'direction','Sandbox free draft');
 if not exists(select 1 from public.marketing_ai_runs where id=r.id and stage='b_produce') then raise exception 'Sandbox did not automatically queue render';end if;
 if exists(select 1 from public.marketing_ai_decisions where run_id=r.id and action='production_budget') then raise exception 'Invented spending approval';end if;
end$$;
reset role;
set local role service_role;
do $$declare c jsonb; jid uuid;begin
 c=public.marketing_ai_claim();jid=(c->'job'->>'id')::uuid;
 if c->'job'->>'step'<>'b_produce' then raise exception 'Sandbox render queue missing';end if;
 update public.marketing_ai_jobs set lease_until=now()-interval '1 second' where id=jid;
 c=public.marketing_ai_claim();if (c->'job'->>'failures')::integer<>1 then raise exception 'Expired lease not counted';end if;
 update public.marketing_ai_jobs set lease_until=now()-interval '1 second' where id=jid;
 c=public.marketing_ai_claim();if (c->'job'->>'failures')::integer<>2 then raise exception 'Second expired lease not counted';end if;
 update public.marketing_ai_jobs set lease_until=now()-interval '1 second' where id=jid;
 c=public.marketing_ai_claim();if c is not null then raise exception 'Expired worker retried without bound';end if;
 if not exists(select 1 from public.marketing_ai_jobs where id=jid and state='blocked' and last_error='worker_lease_expired') then raise exception 'Expired worker not blocked';end if;
end$$;
reset role;
select 'PASS: outbox, dedup, exclusive lease, stale lease, duplicate finish, role guards, direction gate, spending gate, stale revision cancellation' as verification;
rollback;
