-- Durable marketing workflow. No Meta write or ad activation capability.
create schema if not exists nlba_marketing_private;
revoke all on schema nlba_marketing_private from public,anon,authenticated;
grant usage on schema nlba_marketing_private to authenticated,service_role;

create table public.marketing_ai_roles (
 user_id uuid references auth.users(id), role text check(role in ('creative','quality','budget')),
 primary key(user_id,role)
);
alter table public.marketing_ai_roles enable row level security;
revoke all on public.marketing_ai_roles from anon,authenticated;
grant select on public.marketing_ai_roles to authenticated;
grant all on public.marketing_ai_roles to service_role;
create policy own_ai_role on public.marketing_ai_roles for select to authenticated using(user_id=(select auth.uid()));
-- Identities verified against auth.users; no client-selected permissions.
insert into public.marketing_ai_roles values
 ('0f65c28e-ac91-4ce0-b87d-1f32a1a29c75','creative'),
 ('698aa1a6-85a5-486d-a59b-d9d5d8293efc','quality');

create table public.marketing_ai_runs (
 id uuid primary key default gen_random_uuid(), brief_id uuid not null references public.marketing_briefs(id),
 source_revision integer not null, cycle integer not null default 1, version integer not null default 1,
 stage text not null check(stage in ('a_review','awaiting_brief','b_direction','awaiting_direction','awaiting_production_budget','b_produce','awaiting_quality','awaiting_product','c_plan','awaiting_plan','d_report','report_ready','cancelled')),
 outputs jsonb not null default '{}', feedback text not null default '',
 last_error text, created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(brief_id,source_revision)
);
create index marketing_ai_runs_brief_idx on public.marketing_ai_runs(brief_id);
alter table public.marketing_ai_runs enable row level security;
revoke all on public.marketing_ai_runs from anon,authenticated;
grant select on public.marketing_ai_runs to authenticated;
grant all on public.marketing_ai_runs to service_role;
create policy ai_runs_read on public.marketing_ai_runs for select to authenticated using(exists(select 1 from public.marketing_briefs b where b.id=brief_id));
create policy marketing_ai_reviewers_read on public.marketing_briefs for select to authenticated using(exists(select 1 from public.marketing_ai_roles r where r.user_id=(select auth.uid())));

create table public.marketing_ai_jobs (
 id uuid primary key default gen_random_uuid(), run_id uuid not null references public.marketing_ai_runs(id), cycle integer not null,
 step text not null check(step in ('a_review','b_direction','b_produce','c_plan','d_report')),
 state text not null default 'queued' check(state in ('queued','running','succeeded','blocked','failed','cancelled')),
 failures integer not null default 0, available_at timestamptz not null default now(),
 lease_token uuid, lease_until timestamptz, progress jsonb not null default '{}', last_error text,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(run_id,cycle,step)
);
create index marketing_ai_jobs_due_idx on public.marketing_ai_jobs(available_at) where state in ('queued','running');
alter table public.marketing_ai_jobs enable row level security;
revoke all on public.marketing_ai_jobs from anon,authenticated;
grant select on public.marketing_ai_jobs to authenticated;
grant all on public.marketing_ai_jobs to service_role;
create policy ai_jobs_read on public.marketing_ai_jobs for select to authenticated using(exists(select 1 from public.marketing_ai_runs r where r.id=run_id));

create table public.marketing_ai_decisions (
 id uuid primary key default gen_random_uuid(),run_id uuid not null references public.marketing_ai_runs(id),cycle integer not null,
 action text not null, actor uuid not null references auth.users(id), run_version integer not null,
 note text not null default '', created_at timestamptz not null default now(),unique(run_id,cycle,action)
);
alter table public.marketing_ai_decisions enable row level security;
revoke all on public.marketing_ai_decisions from anon,authenticated;
grant select on public.marketing_ai_decisions to authenticated;
grant all on public.marketing_ai_decisions to service_role;
create policy ai_decisions_read on public.marketing_ai_decisions for select to authenticated using(exists(select 1 from public.marketing_ai_runs r where r.id=run_id));

create function nlba_marketing_private.enqueue(p_run uuid,p_step text) returns void language sql security definer set search_path='' as $$
 insert into public.marketing_ai_jobs(run_id,cycle,step,available_at)
 select id,cycle,p_step,now()+case when p_step='a_review' then interval '30 seconds' else interval '0 seconds' end
 from public.marketing_ai_runs where id=p_run and stage=p_step
 on conflict(run_id,cycle,step) do nothing;
$$;
revoke all on function nlba_marketing_private.enqueue(uuid,text) from public,anon,authenticated;

create function nlba_marketing_private.brief_event() returns trigger language plpgsql security definer set search_path='' as $$
declare rid uuid;
begin
 if tg_op='INSERT' or new.revision<>old.revision then
  update public.marketing_ai_runs set stage='cancelled',version=version+1,updated_at=now() where brief_id=new.id and source_revision<>new.revision and stage<>'cancelled';
  update public.marketing_ai_jobs j set state='cancelled',lease_token=null,updated_at=now() from public.marketing_ai_runs r where j.run_id=r.id and r.brief_id=new.id and r.stage='cancelled' and j.state in ('queued','running','blocked');
  insert into public.marketing_ai_runs(brief_id,source_revision,stage) values(new.id,new.revision,'a_review') on conflict do nothing returning id into rid;
  if rid is not null then perform nlba_marketing_private.enqueue(rid,'a_review');end if;
 elsif old.status='pending_brief' and new.status='waiting_connections' and new.approved_by is not null then
  insert into public.marketing_ai_runs(brief_id,source_revision,stage) values(new.id,new.revision,'b_direction') on conflict(brief_id,source_revision) do update set stage='b_direction',version=public.marketing_ai_runs.version+1,updated_at=now(),last_error=null returning id into rid;
  update public.marketing_ai_jobs set state='cancelled',lease_token=null where run_id=rid and step='a_review' and state in ('queued','running');
  perform nlba_marketing_private.enqueue(rid,'b_direction');
 end if;
 return new;
end;$$;
revoke all on function nlba_marketing_private.brief_event() from public,anon,authenticated;
create trigger marketing_ai_outbox after insert or update on public.marketing_briefs for each row execute function nlba_marketing_private.brief_event();

-- Explicit enrollment of an existing brief does not invent any approval.
create function nlba_marketing_private.start_run(p_brief uuid,p_revision integer) returns uuid language plpgsql security definer set search_path='' as $$
declare b public.marketing_briefs; rid uuid; next_step text;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Cần đăng nhập';end if;
 select * into b from public.marketing_briefs where id=p_brief for update;
 if not found or b.revision<>p_revision then raise exception 'Phiên bản đã thay đổi';end if;
 if not exists(select 1 from public.marketing_ai_roles where user_id=auth.uid() and role='creative') then raise exception 'Chỉ An Vũ mở luồng cho hồ sơ cũ';end if;
 if b.status not in ('pending_brief','waiting_connections') then raise exception 'Hồ sơ cũ cần sửa brief và duyệt lại để chạy luồng AI';end if;
 next_step=case when b.status='waiting_connections' and b.approved_by is not null then 'b_direction' else 'a_review' end;
 insert into public.marketing_ai_runs(brief_id,source_revision,stage) values(b.id,b.revision,next_step) on conflict(brief_id,source_revision) do nothing returning id into rid;
 if rid is null then select id into rid from public.marketing_ai_runs where brief_id=b.id and source_revision=b.revision;else perform nlba_marketing_private.enqueue(rid,next_step);end if;
 return rid;
end;$$;
create function public.marketing_ai_start(p_brief uuid,p_revision integer) returns uuid language sql security invoker set search_path='' as $$select nlba_marketing_private.start_run(p_brief,p_revision)$$;
revoke all on function public.marketing_ai_start(uuid,integer),nlba_marketing_private.start_run(uuid,integer) from public,anon;
grant execute on function public.marketing_ai_start(uuid,integer),nlba_marketing_private.start_run(uuid,integer) to authenticated;

create function nlba_marketing_private.decide(p_run uuid,p_version integer,p_action text,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare r public.marketing_ai_runs; b public.marketing_briefs; needed text; next_stage text;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Cần đăng nhập';end if;
 -- Lock brief first, consistently with outbox/finish to avoid deadlocks.
 select b0.* into b from public.marketing_briefs b0 join public.marketing_ai_runs r0 on r0.brief_id=b0.id where r0.id=p_run for update of b0;
 select * into r from public.marketing_ai_runs where id=p_run for update;
 if not found or b.revision<>r.source_revision or r.stage='cancelled' or r.version<>p_version then raise exception 'Hồ sơ đã thay đổi. Đọc lại trước khi duyệt';end if;
 if length(coalesce(p_note,''))>4000 then raise exception 'Góp ý tối đa 4000 ký tự';end if;
 needed=case when p_action in ('direction','product','revise') then 'creative' when p_action='quality' then 'quality' when p_action in ('production_budget','plan') then 'budget' end;
 if needed is null or not exists(select 1 from public.marketing_ai_roles where user_id=auth.uid() and role=needed) then raise exception 'Tài khoản không có quyền duyệt bước này';end if;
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
create function public.marketing_ai_decide(p_run uuid,p_version integer,p_action text,p_note text default '') returns void language sql security invoker set search_path='' as $$ select nlba_marketing_private.decide(p_run,p_version,p_action,p_note) $$;
revoke all on function public.marketing_ai_decide(uuid,integer,text,text),nlba_marketing_private.decide(uuid,integer,text,text) from public,anon;
grant execute on function public.marketing_ai_decide(uuid,integer,text,text),nlba_marketing_private.decide(uuid,integer,text,text) to authenticated;

create function public.marketing_ai_claim() returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.marketing_ai_jobs; r public.marketing_ai_runs; b public.marketing_briefs;
begin
 if current_user<>'service_role' then raise exception 'Server only';end if;
 update public.marketing_ai_jobs x set state='cancelled',lease_token=null from public.marketing_ai_runs y,public.marketing_briefs z where x.run_id=y.id and y.brief_id=z.id and (z.revision<>y.source_revision or y.stage<>x.step or x.cycle<>y.cycle) and x.state in ('queued','running','blocked');
 select * into j from public.marketing_ai_jobs where (state='queued' and available_at<=now()) or (state='running' and lease_until<now()) order by available_at for update skip locked limit 1;
 if not found then return null;end if;
 update public.marketing_ai_jobs set state='running',lease_token=gen_random_uuid(),lease_until=now()+interval '90 seconds',updated_at=now() where id=j.id returning * into j;
 select * into r from public.marketing_ai_runs where id=j.run_id;
 select * into b from public.marketing_briefs where id=r.brief_id;
 return jsonb_build_object('job',to_jsonb(j),'run',to_jsonb(r),'brief',jsonb_build_object('id',b.id,'revision',b.revision,'raw_brief',b.raw_brief,'extracted',b.extracted,'media_files',b.media_files,'approved_by',b.approved_by));
end;$$;
revoke all on function public.marketing_ai_claim() from public,anon,authenticated;
grant execute on function public.marketing_ai_claim() to service_role;

create function public.marketing_ai_checkpoint(p_job uuid,p_lease uuid,p_progress jsonb) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if current_user<>'service_role' then raise exception 'Server only';end if;
 update public.marketing_ai_jobs j set progress=p_progress,updated_at=now() from public.marketing_ai_runs r,public.marketing_briefs b where j.id=p_job and j.lease_token=p_lease and j.state='running' and j.lease_until>now() and r.id=j.run_id and b.id=r.brief_id and b.revision=r.source_revision and r.stage=j.step and r.cycle=j.cycle;
 return found;
end;$$;
revoke all on function public.marketing_ai_checkpoint(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.marketing_ai_checkpoint(uuid,uuid,jsonb) to service_role;

create function public.marketing_ai_finish(p_job uuid,p_lease uuid,p_result jsonb default null,p_error text default null,p_retry boolean default false,p_wait boolean default false) returns boolean language plpgsql security invoker set search_path='' as $$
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
 next_stage=case j.step when 'a_review' then 'awaiting_brief' when 'b_direction' then 'awaiting_direction' when 'b_produce' then 'awaiting_quality' when 'c_plan' then 'awaiting_plan' when 'd_report' then 'report_ready' end;
 update public.marketing_ai_jobs set state='succeeded',lease_token=null,lease_until=null,last_error=null,updated_at=now() where id=j.id;
 update public.marketing_ai_runs set stage=next_stage,outputs=jsonb_set(outputs,array[j.step],p_result),version=version+1,last_error=null,updated_at=now() where id=r.id;
 return true;
end;$$;
revoke all on function public.marketing_ai_finish(uuid,uuid,jsonb,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.marketing_ai_finish(uuid,uuid,jsonb,text,boolean,boolean) to service_role;

-- Cron credential is transferred server-to-server, never returned in an API response.
create function nlba_marketing_private.configure_cron(p_gateway text,p_server text) returns void language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'Server only';end if;
 if p_gateway !~ '^eyJ' or length(p_server)<30 then raise exception 'Invalid credential';end if;
 select id into sid from vault.secrets where name='nlba_marketing_gateway';
 if sid is null then perform vault.create_secret(p_gateway,'nlba_marketing_gateway');else perform vault.update_secret(sid,p_gateway);end if;
 select id into sid from vault.secrets where name='nlba_marketing_server';
 if sid is null then perform vault.create_secret(p_server,'nlba_marketing_server');else perform vault.update_secret(sid,p_server);end if;
 perform cron.schedule('nlba-marketing-worker','* * * * *','select nlba_marketing_private.dispatch()');
end;$$;
create function public.marketing_ai_configure_cron(p_gateway text,p_server text) returns void language sql security invoker set search_path='' as $$ select nlba_marketing_private.configure_cron(p_gateway,p_server) $$;
revoke all on function public.marketing_ai_configure_cron(text,text),nlba_marketing_private.configure_cron(text,text) from public,anon,authenticated;
grant execute on function public.marketing_ai_configure_cron(text,text),nlba_marketing_private.configure_cron(text,text) to service_role;
create function nlba_marketing_private.dispatch() returns bigint language plpgsql security definer set search_path='' as $$
declare gateway text;server_key text;request_id bigint;
begin
 if not exists(select 1 from public.marketing_ai_jobs where (state='queued' and available_at<=now()) or (state='running' and lease_until<now())) then return null;end if;
 select decrypted_secret into gateway from vault.decrypted_secrets where name='nlba_marketing_gateway';
 select decrypted_secret into server_key from vault.decrypted_secrets where name='nlba_marketing_server';
 if gateway is null or server_key is null then return null;end if;
 select net.http_post(url:='https://fxxgfihjirxbfmhwarkl.supabase.co/functions/v1/nlba-marketing-worker-v1',headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||gateway,'x-nlba-service-key',server_key),body:='{"action":"drain"}',timeout_milliseconds:=65000) into request_id;
 return request_id;
end;$$;
revoke all on function nlba_marketing_private.dispatch() from public,anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('marketing-ai-artifacts','marketing-ai-artifacts',false,52428800,array['image/jpeg','image/png','video/mp4']) on conflict(id) do nothing;
create policy ai_artifacts_read on storage.objects for select to authenticated using(bucket_id='marketing-ai-artifacts' and exists(select 1 from public.marketing_ai_runs r where r.id::text=split_part(name,'/',1)));

-- Stop the browser-only publisher from skipping direction / quality gates for AI runs.
create function nlba_marketing_private.protect_managed_brief() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.revision=old.revision and exists(select 1 from public.marketing_ai_runs where brief_id=old.id and source_revision=old.revision and stage<>'cancelled') and (new.options is distinct from old.options or (new.status<>old.status and new.status in ('options_ready','approved_creative'))) then raise exception 'Hồ sơ đang chạy AI. Dùng các nút duyệt trong Luồng A–B–C–D';end if;
 return new;
end;$$;
revoke all on function nlba_marketing_private.protect_managed_brief() from public,anon,authenticated;
create trigger zz_marketing_ai_gates before update on public.marketing_briefs for each row execute function nlba_marketing_private.protect_managed_brief();
notify pgrst,'reload schema';
