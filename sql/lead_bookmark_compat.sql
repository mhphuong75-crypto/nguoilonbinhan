create schema if not exists nlba_internal;
revoke all on schema nlba_internal from public,anon,authenticated;
create table public.nlba_lead_month_bookmark_batches (
 run_id bigint not null, thang text not null, campus text not null, nguon text not null,
 so_lead integer not null check(so_lead>=0), snapshot_ts timestamptz not null,
 primary key(run_id,thang,campus,nguon)
);
alter table public.nlba_lead_month_bookmark_batches enable row level security;
revoke all on public.nlba_lead_month_bookmark_batches from public,anon,authenticated;
grant select on public.nlba_lead_month_bookmark_batches to authenticated,service_role;
create policy lead_bookmark_read on public.nlba_lead_month_bookmark_batches for select to authenticated using (
 coalesce((select auth.jwt()->>'is_anonymous'),'false')='false' and
 (lower(coalesce((select auth.jwt()->>'email'),'')) like '%@meschool.vn' or lower(coalesce((select auth.jwt()->>'email'),''))='mhphuong75@gmail.com'));
create function nlba_internal.capture_month_lead_bookmark()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.nlba_lead_month_bookmark_batches(run_id,thang,campus,nguon,so_lead,snapshot_ts)
 select pg_catalog.txid_current(),thang,coalesce(campus,'(chưa gán)'),coalesce(nguon,'(chưa gắn)'),so_lead,pg_catalog.transaction_timestamp() from nlba_new_rows
 where thang ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'
 on conflict(run_id,thang,campus,nguon) do update set so_lead=excluded.so_lead;
 return null;
end;$$;
revoke all on function nlba_internal.capture_month_lead_bookmark() from public,anon,authenticated;
create trigger capture_bookmark_lead_insert after insert on public.crm_lead_thang referencing new table as nlba_new_rows for each statement execute function nlba_internal.capture_month_lead_bookmark();
create trigger capture_bookmark_lead_update after update on public.crm_lead_thang referencing new table as nlba_new_rows for each statement execute function nlba_internal.capture_month_lead_bookmark();
create view public.v_nlba_crm_lead_month_id_source with(security_invoker=true) as
with raw_latest as (
 select distinct on (du_lieu->>'ID') du_lieu d,ts
 from public.stg_raw where nguon='amis_opportunity' and nullif(du_lieu->>'ID','') is not null
 order by du_lieu->>'ID',ts desc,id desc
), raw_rows as (
 select d->>'ID' lead_id, substring(d->>'CreatedDate',1,7) thang,
 coalesce(nullif(nullif(btrim(d->>'CustomField17Text'),''),'-'),s.campus,'(chưa gán)') campus,
 coalesce(nullif(nullif(btrim(d->>'LeadSourceIDText'),''),'-'),'(chưa gắn)') nguon,ts
 from raw_latest r left join public.nlba_crm_lead_month_snapshot s on s.lead_id=r.d->>'ID'
 where d->>'CreatedDate' ~ '^\d{4}-\d{2}-\d{2}'
), snap as (
 select lead_id,to_char(ngay_tao,'YYYY-MM') thang,coalesce(campus,'(chưa gán)') campus,coalesce(nguon,'(chưa gắn)') nguon,captured_at ts from public.nlba_crm_lead_month_snapshot
), raw_stamp as(select thang,max(ts) ts from raw_rows group by thang),
 snap_stamp as(select thang,max(ts) ts from snap group by thang),
 chosen as(
 select r.* from raw_rows r left join snap_stamp s using(thang) join raw_stamp a using(thang) where s.ts is null or a.ts>s.ts
 union all
 select s.* from snap s join snap_stamp a using(thang) left join raw_stamp r using(thang) where (r.ts is null or a.ts>=r.ts) and s.ts=a.ts
)
select thang,campus,nguon,count(*)::integer so_lead,max(ts) snapshot_ts from chosen group by thang,campus,nguon;

create or replace view public.v_nlba_crm_lead_month with(security_invoker=true) as
with existing as (select * from public.v_nlba_crm_lead_month_id_source),
latest_batch as(select distinct on(thang) thang,run_id,snapshot_ts from public.nlba_lead_month_bookmark_batches order by thang,snapshot_ts desc,run_id desc),
existing_stamp as(select thang,max(snapshot_ts) stamp from existing group by thang),
use_batch as(select b.* from latest_batch b left join existing_stamp s using(thang) where s.stamp is null or b.snapshot_ts>s.stamp)
select b.thang,b.campus,b.nguon,b.so_lead,b.snapshot_ts from public.nlba_lead_month_bookmark_batches b join use_batch u on b.thang=u.thang and b.run_id=u.run_id
union all
select e.thang,e.campus,e.nguon,e.so_lead,e.snapshot_ts from existing e where not exists(select 1 from use_batch u where u.thang=e.thang);
revoke all on public.v_nlba_crm_lead_month_id_source from public,anon;
grant select on public.v_nlba_crm_lead_month_id_source to authenticated,service_role;
