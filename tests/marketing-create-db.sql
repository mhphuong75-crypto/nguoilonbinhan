begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","email":"hiendo@meschool.vn","role":"authenticated","is_anonymous":false}',true);
do $$ declare v uuid; r public.marketing_briefs; begin
 insert into public.marketing_briefs(raw_brief,media_folder_url,extracted) values ('KIEM THU GIAO DICH - rollback','https://example.sharepoint.com/test','{"goal":"Thu hút lead"}') returning id into v;
 perform set_config('marketing.test_id',v::text,true);
 select * into r from public.marketing_briefs where id=v;
 if r.status<>'pending_brief' or r.revision<>1 then raise exception 'insert state failed';end if;
 begin update public.marketing_briefs set status='waiting_connections' where id=v;raise exception 'non-reviewer approval incorrectly succeeded';exception when others then if sqlerrm not like '%An Vũ%' then raise;end if;end;
 begin update public.marketing_briefs set options='[{"id":"fake"}]' where id=v;raise exception 'options tampering succeeded';exception when others then if sqlerrm not like '%bộ tạo%' then raise;end if;end;
end $$;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","email":"anvu@meschool.vn","role":"authenticated","is_anonymous":false}',true);
do $$ declare v uuid:=current_setting('marketing.test_id')::uuid; r public.marketing_briefs; begin
 update public.marketing_briefs set status='waiting_connections' where id=v returning * into r;
 if r.status<>'waiting_connections' or r.approved_by<>auth.uid() or r.approved_at is null then raise exception 'reviewer approval failed';end if;
 begin update public.marketing_briefs set status='approved_creative',selected_option='fake' where id=v;raise exception 'invalid transition succeeded';exception when others then if sqlerrm not like '%không hợp lệ%' then raise;end if;end;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","email":"hiendo@meschool.vn","role":"authenticated","is_anonymous":false}',true);
do $$ declare v uuid:=current_setting('marketing.test_id')::uuid; r public.marketing_briefs; begin
 update public.marketing_briefs set raw_brief='KIEM THU SUA BRIEF - rollback' where id=v returning * into r;
 if r.revision<>2 or r.status<>'pending_brief' or r.approved_by is not null or jsonb_array_length(r.options)<>0 then raise exception 'revision invalidation failed';end if;
end $$;
select set_config('request.jwt.claims','{"sub":"33333333-3333-4333-8333-333333333333","email":"stranger@meschool.vn","role":"authenticated","is_anonymous":false}',true);
do $$ begin if exists(select 1 from public.marketing_briefs where id=current_setting('marketing.test_id')::uuid) then raise exception 'unrelated account read another brief';end if;end $$;
set local role anon;
do $$ begin begin perform 1 from public.marketing_briefs;raise exception 'anon read unexpectedly allowed';exception when insufficient_privilege then null;end;end $$;
rollback;
