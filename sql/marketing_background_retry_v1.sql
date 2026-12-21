-- Authorized retry only; never replay an ambiguous provider submission.
create function nlba_marketing_private.retry_job(p_job uuid) returns void language plpgsql security definer set search_path='' as $$
declare j public.marketing_ai_jobs; r public.marketing_ai_runs; b public.marketing_briefs;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or not exists(select 1 from public.marketing_ai_roles where user_id=auth.uid() and role in ('creative','quality')) then raise exception 'Chỉ An Vũ hoặc Hiền được yêu cầu chạy lại';end if;
 select b0.* into b from public.marketing_briefs b0 join public.marketing_ai_runs r0 on r0.brief_id=b0.id join public.marketing_ai_jobs j0 on j0.run_id=r0.id where j0.id=p_job for update of b0;
 select r0.* into r from public.marketing_ai_runs r0 join public.marketing_ai_jobs j0 on j0.run_id=r0.id where j0.id=p_job for update of r0;
 select * into j from public.marketing_ai_jobs where id=p_job for update;
 if not found or j.state<>'blocked' or r.stage<>j.step or r.cycle<>j.cycle or r.source_revision<>b.revision then raise exception 'Tác vụ đã thay đổi hoặc không cần chạy lại';end if;
 if j.step='b_produce' and exists(select 1 from jsonb_each(coalesce(j.progress->'renders','{}')) x where x.value->>'submission_started'='true' and coalesce(x.value->>'id','')='') then raise exception 'Lượt gửi dựng chưa rõ kết quả. Cần đối chiếu Shotstack, không được gửi trùng';end if;
 update public.marketing_ai_jobs set state='queued',failures=0,available_at=now(),last_error=null,lease_token=null,lease_until=null,updated_at=now() where id=j.id;
 update public.marketing_ai_runs set last_error=null,updated_at=now() where id=r.id;
end;$$;
create function public.marketing_ai_retry(p_job uuid) returns void language sql security invoker set search_path='' as $$select nlba_marketing_private.retry_job(p_job)$$;
revoke all on function public.marketing_ai_retry(uuid),nlba_marketing_private.retry_job(uuid) from public,anon;
grant execute on function public.marketing_ai_retry(uuid),nlba_marketing_private.retry_job(uuid) to authenticated;
notify pgrst,'reload schema';
