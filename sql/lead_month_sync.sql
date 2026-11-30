create table public.nlba_lead_month_sync_audit (
 id uuid primary key default gen_random_uuid(), month date not null,
 imported_at timestamptz not null default now(), imported_by uuid not null default auth.uid(),
 records integer not null, previous_rows jsonb not null
);
alter table public.nlba_lead_month_sync_audit enable row level security;
revoke all on public.nlba_lead_month_sync_audit from public, anon, authenticated;
grant insert,select on public.nlba_lead_month_sync_audit to authenticated;
create policy lead_sync_audit_editor on public.nlba_lead_month_sync_audit for all to authenticated
using (lower(coalesce((select auth.jwt()->>'email'),'')) in ('hiendo@meschool.vn','chatgpt@meschool.vn') and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false')
with check (imported_by=(select auth.uid()) and lower(coalesce((select auth.jwt()->>'email'),'')) in ('hiendo@meschool.vn','chatgpt@meschool.vn') and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
grant insert,update,delete on public.nlba_crm_lead_month_snapshot to authenticated;
create policy lead_month_sync_editor on public.nlba_crm_lead_month_snapshot for all to authenticated
using (lower(coalesce((select auth.jwt()->>'email'),'')) in ('hiendo@meschool.vn','chatgpt@meschool.vn') and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false')
with check (lower(coalesce((select auth.jwt()->>'email'),'')) in ('hiendo@meschool.vn','chatgpt@meschool.vn') and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');
create function public.nlba_sync_lead_month(p_month text,p_records jsonb,p_total integer,p_complete boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare first_day date; stamp timestamptz:=clock_timestamp(); n integer; actual integer; backup jsonb;
begin
 if auth.uid() is null or lower(coalesce(auth.jwt()->>'email','')) not in ('hiendo@meschool.vn','chatgpt@meschool.vn') or coalesce(auth.jwt()->>'is_anonymous','false')<>'false' then raise exception 'Không có quyền đồng bộ lead';end if;
 if p_month !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' or p_complete is distinct from true or jsonb_typeof(p_records) is distinct from 'array' then raise exception 'Bản đồng bộ không hợp lệ';end if;
 first_day:=(p_month||'-01')::date;n:=jsonb_array_length(p_records);
 if n<1 or n>20000 or n is distinct from p_total then raise exception 'Thiếu hồ sơ hoặc tổng số không khớp';end if;
 if exists(select 1 from jsonb_array_elements(p_records) r where coalesce(r->>'lead_id','') !~ '^[1-9][0-9]{0,15}$' or coalesce(r->>'ngay_tao','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or length(coalesce(r->>'campus',''))>180 or length(coalesce(r->>'nguon',''))>180) then raise exception 'Sai mã/ngày/campus/nguồn';end if;
 if (select count(distinct r->>'lead_id') from jsonb_array_elements(p_records) r)<>n then raise exception 'Trùng mã tuyển sinh';end if;
 if exists(select 1 from jsonb_array_elements(p_records) r where (r->>'ngay_tao')::date<first_day or (r->>'ngay_tao')::date>=first_day+interval '1 month') then raise exception 'Có hồ sơ ngoài tháng';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('nlba_lead_month_'||p_month));
 select coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) into backup from public.nlba_crm_lead_month_snapshot s where ngay_tao>=first_day and ngay_tao<first_day+interval '1 month';
 insert into public.nlba_lead_month_sync_audit(month,records,previous_rows) values(first_day,n,backup);
 delete from public.nlba_crm_lead_month_snapshot where ngay_tao>=first_day and ngay_tao<first_day+interval '1 month';
 insert into public.nlba_crm_lead_month_snapshot(lead_id,ngay_tao,campus,nguon,captured_at)
 select r->>'lead_id',(r->>'ngay_tao')::date,nullif(btrim(r->>'campus'),''),nullif(btrim(r->>'nguon'),''),stamp from jsonb_array_elements(p_records) r
 on conflict(lead_id) do update set ngay_tao=excluded.ngay_tao,campus=excluded.campus,nguon=excluded.nguon,captured_at=excluded.captured_at;
 select sum(so_lead)::integer into actual from public.v_nlba_crm_lead_month where thang=p_month;
 if actual is distinct from n then raise exception 'Nguồn báo cáo trả %, khác % hồ sơ. Đã hủy toàn bộ lần lưu.',actual,n;end if;
 return jsonb_build_object('month',p_month,'records',n,'report_total',actual,'captured_at',stamp);
end;$$;
revoke all on function public.nlba_sync_lead_month(text,jsonb,integer,boolean) from public,anon;
grant execute on function public.nlba_sync_lead_month(text,jsonb,integer,boolean) to authenticated;
