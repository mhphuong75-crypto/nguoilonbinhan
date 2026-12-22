CREATE OR REPLACE FUNCTION nlba_marketing_private.decide(p_run uuid, p_version integer, p_action text, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.marketing_ai_runs; b public.marketing_briefs; needed text; next_stage text;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Cần đăng nhập';end if;
 -- Lock brief first, consistently with outbox/finish to avoid deadlocks.
 select b0.* into b from public.marketing_briefs b0 join public.marketing_ai_runs r0 on r0.brief_id=b0.id where r0.id=p_run for update of b0;
 select * into r from public.marketing_ai_runs where id=p_run for update;
 if not found or b.revision<>r.source_revision or r.stage='cancelled' or r.version<>p_version then raise exception 'Hồ sơ đã thay đổi. Đọc lại trước khi duyệt';end if;
 if length(coalesce(p_note,''))>4000 then raise exception 'Góp ý tối đa 4000 ký tự';end if;
 needed=case when p_action in ('direction','product','revise') then 'creative' when p_action in ('production_budget','plan') then 'budget' end;
 if needed is null or not (exists(select 1 from public.marketing_ai_roles where user_id=auth.uid() and role=needed) or (needed='budget' and nlba_marketing_private.is_budget_reviewer())) then raise exception 'Tài khoản không có quyền duyệt bước này';end if;
 if p_action='direction' and r.stage='awaiting_direction' then
  if r.outputs->'b_direction'->>'production_spec_verified'='false' then raise exception 'B0 chưa đối chiếu tư liệu thật và bản hướng dẫn dựng; chưa mở sản xuất';end if;
  if jsonb_array_length(coalesce(r.outputs->'b_direction'->'posters','[]'))<>2 or jsonb_array_length(coalesce(r.outputs->'b_direction'->'video'->'source_paths','[]')) not between 1 and 3 or exists(
   select 1 from jsonb_array_elements(r.outputs->'b_direction'->'posters') p where not exists(select 1 from jsonb_array_elements(b.media_files) f where f->>'path'=p->>'source_path' and f->>'consent'='true' and (f->>'type' like 'image/%' or (f->>'type' like 'video/%' and r.outputs->'b_direction'->>'production_spec_verified'='true')))
  ) or exists(select 1 from jsonb_array_elements_text(r.outputs->'b_direction'->'video'->'source_paths') p where not exists(select 1 from jsonb_array_elements(b.media_files) f where f->>'path'=p and f->>'consent'='true')) then raise exception 'Cần 2 poster dùng ảnh thật và video có tư liệu đúng brief. Bổ sung ảnh/video rồi duyệt lại brief';end if;
  select case when mode='sandbox' then 'b_produce' else 'awaiting_production_budget' end into next_stage from nlba_marketing_private.runtime_config where singleton;
 elsif p_action='production_budget' and r.stage='awaiting_production_budget' then
  if trim(coalesce(p_note,''))='' then raise exception 'Đức Anh cần ghi mức chi cho tối đa 3 lượt dựng (2 poster + 1 video 15 giây)';end if;
  next_stage='b_produce';
 elsif p_action='product' and r.stage='awaiting_product' then next_stage='c_plan';
 elsif p_action='plan' and r.stage='awaiting_plan' then
  if trim(coalesce(p_note,''))='' then raise exception 'Ghi ngân sách và lịch được duyệt';end if;
  next_stage='d_report';
 elsif p_action='revise' and r.stage in ('awaiting_direction','awaiting_production_budget','awaiting_quality','awaiting_product','awaiting_plan','report_ready') then
  if length(trim(coalesce(p_note,'')))<3 or r.cycle>=4 then raise exception 'Cần góp ý cụ thể, tối đa 3 vòng chỉnh';end if;
  update public.marketing_ai_jobs set state='cancelled',lease_token=null where run_id=r.id and state in ('queued','running','blocked');
  update public.marketing_ai_runs set cycle=cycle+1,outputs=jsonb_build_object('a_review',outputs->'a_review'),feedback=p_note,stage='b_direction',version=version+1,last_error=null,updated_at=now() where id=r.id;
  insert into public.marketing_ai_decisions(run_id,cycle,action,actor,run_version,note) values(r.id,r.cycle,p_action,auth.uid(),r.version,p_note);
  perform nlba_marketing_private.enqueue(r.id,'b_direction');return;
 else raise exception 'Chưa đến bước duyệt này';end if;
 insert into public.marketing_ai_decisions(run_id,cycle,action,actor,run_version,note) values(r.id,r.cycle,p_action,auth.uid(),r.version,coalesce(p_note,''));
 update public.marketing_ai_runs set stage=next_stage,version=version+1,last_error=null,updated_at=now() where id=r.id;
 if next_stage in ('b_produce','c_plan','d_report') then perform nlba_marketing_private.enqueue(r.id,next_stage);end if;
end;$function$;
CREATE OR REPLACE FUNCTION public.marketing_ai_finish(p_job uuid, p_lease uuid, p_result jsonb DEFAULT NULL::jsonb, p_error text DEFAULT NULL::text, p_retry boolean DEFAULT false, p_wait boolean DEFAULT false)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare j public.marketing_ai_jobs; r public.marketing_ai_runs; b public.marketing_briefs; next_stage text;
begin
 if current_user<>'service_role' then raise exception 'Server only';end if;
 select b0.* into b from public.marketing_briefs b0 join public.marketing_ai_runs r0 on r0.brief_id=b0.id join public.marketing_ai_jobs j0 on j0.run_id=r0.id where j0.id=p_job for update of b0;
 select r0.* into r from public.marketing_ai_runs r0 join public.marketing_ai_jobs j0 on j0.run_id=r0.id where j0.id=p_job for update of r0;
 select * into j from public.marketing_ai_jobs where id=p_job for update;
 if not found or j.state<>'running' or j.lease_token is distinct from p_lease or j.lease_until<now() then return false;end if;
 if b.revision<>r.source_revision or r.stage<>j.step or j.cycle<>r.cycle then update public.marketing_ai_jobs set state='cancelled',lease_token=null where id=j.id;return false;end if;
 if p_wait then update public.marketing_ai_jobs set state='queued',available_at=now()+interval '1 minute',lease_token=null,lease_until=null,updated_at=now() where id=j.id;return true;end if;
 if p_error is not null then
  if p_error !~ '^[a-z0-9_]{1,100}$' then raise exception 'Only safe error codes';end if;
  update public.marketing_ai_jobs set failures=failures+1,state=case when p_retry and failures<2 then 'queued' else 'blocked' end,available_at=now()+interval '2 minutes',last_error=p_error,lease_token=null,lease_until=null,updated_at=now() where id=j.id;
  update public.marketing_ai_runs set last_error=p_error,updated_at=now() where id=r.id;return true;
 end if;
 if jsonb_typeof(p_result) is distinct from 'object' or octet_length(p_result::text)>100000 then raise exception 'Invalid result';end if;
 next_stage=case j.step when 'a_review' then 'awaiting_brief' when 'b_direction' then 'awaiting_direction' when 'b_produce' then 'awaiting_product' when 'c_plan' then 'awaiting_plan' when 'd_report' then 'report_ready' end;
 update public.marketing_ai_jobs set state='succeeded',lease_token=null,lease_until=null,last_error=null,updated_at=now() where id=j.id;
 update public.marketing_ai_runs set stage=next_stage,outputs=jsonb_set(outputs,array[j.step],p_result),version=version+1,last_error=null,updated_at=now() where id=r.id;
 return true;
end;$function$;
update public.marketing_ai_runs r set stage='awaiting_product',version=version+1,updated_at=now() from public.marketing_briefs b where b.id=r.brief_id and b.revision=r.source_revision and r.stage='awaiting_quality' and jsonb_typeof(r.outputs->'b_produce')='object';
