-- Explicit authorization by Hiền: anhduc@meschool.vn. Account need not exist yet.
-- Match verified server-side Auth email, never client-selected or user_metadata role.
create function nlba_marketing_private.is_budget_reviewer() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false) and exists(select 1 from auth.users where id=auth.uid() and lower(email)='anhduc@meschool.vn' and email_confirmed_at is not null)
$$;
revoke all on function nlba_marketing_private.is_budget_reviewer() from public,anon;
grant execute on function nlba_marketing_private.is_budget_reviewer() to authenticated;
create function public.marketing_ai_my_roles() returns table(role text) language sql stable security invoker set search_path='' as $$
 select r.role from public.marketing_ai_roles r where r.user_id=auth.uid()
 union select 'budget' where nlba_marketing_private.is_budget_reviewer()
$$;
revoke all on function public.marketing_ai_my_roles() from public,anon;
grant execute on function public.marketing_ai_my_roles() to authenticated;
alter policy marketing_ai_reviewers_read on public.marketing_briefs using(exists(select 1 from public.marketing_ai_roles r where r.user_id=(select auth.uid())) or (select nlba_marketing_private.is_budget_reviewer()));
create or replace function nlba_marketing_private.decide(p_run uuid,p_version integer,p_action text,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare r public.marketing_ai_runs; b public.marketing_briefs; needed text; next_stage text;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Cần đăng nhập';end if;
 -- Lock brief first, consistently with outbox/finish to avoid deadlocks.
 select b0.* into b from public.marketing_briefs b0 join public.marketing_ai_runs r0 on r0.brief_id=b0.id where r0.id=p_run for update of b0;
 select * into r from public.marketing_ai_runs where id=p_run for update;
 if not found or b.revision<>r.source_revision or r.stage='cancelled' or r.version<>p_version then raise exception 'Hồ sơ đã thay đổi. Đọc lại trước khi duyệt';end if;
 if length(coalesce(p_note,''))>4000 then raise exception 'Góp ý tối đa 4000 ký tự';end if;
 needed=case when p_action in ('direction','product','revise') then 'creative' when p_action='quality' then 'quality' when p_action in ('production_budget','plan') then 'budget' end;
 if needed is null or not (exists(select 1 from public.marketing_ai_roles where user_id=auth.uid() and role=needed) or (needed='budget' and nlba_marketing_private.is_budget_reviewer())) then raise exception 'Tài khoản không có quyền duyệt bước này';end if;
 if p_action='direction' and r.stage='awaiting_direction' then
  if jsonb_array_length(coalesce(r.outputs->'b_direction'->'posters','[]'))<>2 or jsonb_array_length(coalesce(r.outputs->'b_direction'->'video'->'source_paths','[]')) not between 1 and 3 or exists(
   select 1 from jsonb_array_elements(r.outputs->'b_direction'->'posters') p where not exists(select 1 from jsonb_array_elements(b.media_files) f where f->>'path'=p->>'source_path' and f->>'consent'='true' and f->>'type' like 'image/%')
  ) or exists(select 1 from jsonb_array_elements_text(r.outputs->'b_direction'->'video'->'source_paths') p where not exists(select 1 from jsonb_array_elements(b.media_files) f where f->>'path'=p and f->>'consent'='true')) then raise exception 'Cần 2 poster dùng ảnh thật và video có tư liệu đúng brief. Bổ sung ảnh/video rồi duyệt lại brief';end if;
  next_stage='awaiting_production_budget';
 elsif p_action='production_budget' and r.stage='awaiting_production_budget' then
  if trim(coalesce(p_note,''))='' then raise exception 'Đức Anh cần ghi mức chi cho tối đa 3 lượt dựng (2 poster + 1 video 15 giây)';end if;
  next_stage='b_produce';
 elsif p_action='quality' and r.stage='awaiting_quality' then next_stage='awaiting_product';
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
end;$$;

notify pgrst,'reload schema';
