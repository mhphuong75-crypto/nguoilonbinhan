-- Bound retries even if the Edge process dies before it can record failure.
create or replace function public.marketing_ai_claim() returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.marketing_ai_jobs; r public.marketing_ai_runs; b public.marketing_briefs;
begin
 if current_user<>'service_role' then raise exception 'Server only';end if;
 update public.marketing_ai_jobs x set state='cancelled',lease_token=null from public.marketing_ai_runs y,public.marketing_briefs z where x.run_id=y.id and y.brief_id=z.id and (z.revision<>y.source_revision or y.stage<>x.step or x.cycle<>y.cycle) and x.state in ('queued','running','blocked');
 update public.marketing_ai_jobs set state='blocked',last_error='worker_lease_expired',lease_token=null,lease_until=null,updated_at=now() where state='running' and lease_until<now() and failures>=2;
 select * into j from public.marketing_ai_jobs where (state='queued' and available_at<=now()) or (state='running' and lease_until<now()) order by available_at for update skip locked limit 1;
 if not found then return null;end if;
 update public.marketing_ai_jobs set state='running',failures=failures+case when state='running' then 1 else 0 end,lease_token=gen_random_uuid(),lease_until=now()+interval '90 seconds',updated_at=now() where id=j.id returning * into j;
 select * into r from public.marketing_ai_runs where id=j.run_id;
 select * into b from public.marketing_briefs where id=r.brief_id;
 return jsonb_build_object('job',to_jsonb(j),'run',to_jsonb(r),'brief',jsonb_build_object('id',b.id,'revision',b.revision,'raw_brief',b.raw_brief,'extracted',b.extracted,'media_files',b.media_files,'approved_by',b.approved_by));
end;$$;

notify pgrst,'reload schema';
