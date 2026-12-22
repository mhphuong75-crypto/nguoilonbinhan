create table if not exists public.nlba_supa_stage_v1(
 batch text not null check (length(batch)<100),
 kind text not null check(kind in ('p','t')),
 part integer not null check(part>=0),
 data jsonb not null check(jsonb_typeof(data)='array'),
 created_at timestamptz not null default now(),
 primary key(batch,kind,part)
);
alter table public.nlba_supa_stage_v1 enable row level security;
revoke all on public.nlba_supa_stage_v1 from public,anon,authenticated;
grant select,insert,update,delete on public.nlba_supa_stage_v1 to service_role;

create or replace function public.nlba_supa_publish_staged_v1(p_raw_ids bigint[],p_phieu_parts integer,p_truot_parts integer,p_phieu_count integer,p_truot_count integer)
returns jsonb language plpgsql security definer set search_path='' set statement_timeout='120s' set lock_timeout='10s' as $$
declare
  files text[]; received timestamptz; previous timestamptz; first_day date; last_day date;
  w_start date; w_end date; n integer; nt integer; matched integer; batch_id text:=array_to_string(p_raw_ids,'-'); t0 timestamptz:=clock_timestamp();
begin
  perform pg_advisory_xact_lock(hashtext('nlba_supa_publish_v1'));
  select array_agg(du_lieu->>'tep'),max(ts),min((du_lieu->>'tu')::timestamptz at time zone 'Asia/Ho_Chi_Minh')::date,
    max((du_lieu->>'den')::timestamptz at time zone 'Asia/Ho_Chi_Minh')::date
    into files,received,w_start,w_end
  from public.stg_raw where id=any(p_raw_ids) and nguon='supa';
  if cardinality(files) is distinct from 2 or (
    select count(distinct du_lieu->>'nhom')=2 and count(distinct (du_lieu->>'tu',du_lieu->>'den'))=1
      and bool_and((du_lieu->>'nhom'='an_toan' and du_lieu->>'so_bieu_mau'='16') or (du_lieu->>'nhom'='abc' and du_lieu->>'so_bieu_mau'='3'))
    from public.stg_raw where id=any(p_raw_ids) and nguon='supa'
  ) is not true then raise exception 'SUPA_PAIR_INVALID'; end if;
  select luc into previous from public.lan_lam_moi where ten='supa_raw';
  if previous is not null and previous>=received then return jsonb_build_object('status','already_published','received_at',received); end if;

  create temporary table supa_import_p (like public.supa_phieu including defaults) on commit drop;
  create temporary table supa_import_t (like public.supa_truot including defaults) on commit drop;
  if p_phieu_parts<=0 or p_truot_parts<=0 or p_phieu_count<=0 or p_truot_count<0
    or (select count(*) from public.nlba_supa_stage_v1 where batch=batch_id and kind='p' and part>=0 and part<p_phieu_parts)<>p_phieu_parts
    or (select count(*) from public.nlba_supa_stage_v1 where batch=batch_id and kind='t' and part>=0 and part<p_truot_parts)<>p_truot_parts
    or (select count(*) from public.nlba_supa_stage_v1 where batch=batch_id)<>p_phieu_parts+p_truot_parts
  then raise exception 'SUPA_STAGE_INCOMPLETE'; end if;
  insert into pg_temp.supa_import_p
    select r.* from public.nlba_supa_stage_v1 s cross join lateral jsonb_populate_recordset(null::public.supa_phieu,s.data) r
    where s.batch=batch_id and s.kind='p';
  insert into pg_temp.supa_import_t
    select r.* from public.nlba_supa_stage_v1 s cross join lateral jsonb_populate_recordset(null::public.supa_truot,s.data) r
    where s.batch=batch_id and s.kind='t';
  create index on pg_temp.supa_import_p(id);
  create index on pg_temp.supa_import_t(phieu_id);
  analyze pg_temp.supa_import_p;
  analyze pg_temp.supa_import_t;
  select count(*),min(ngay),max(ngay) into n,first_day,last_day from pg_temp.supa_import_p;
  select count(*) into nt from pg_temp.supa_import_t;
  if n<>p_phieu_count or nt<>p_truot_count or n=0 or (select count(distinct id) from pg_temp.supa_import_p)<>n
    or (select count(distinct tep) from pg_temp.supa_import_p)<>2
    or exists(select 1 from pg_temp.supa_import_p where tep is null or not (tep=any(files)) or ngay is null or ngay<w_start or ngay>w_end or so_cau<=0 or so_dat<0 or so_dat>so_cau)
    or (select count(distinct khoa) from pg_temp.supa_import_t)<>nt
    or exists(select 1 from pg_temp.supa_import_t t left join pg_temp.supa_import_p p on p.id=t.phieu_id where p.id is null or t.ngay is distinct from p.ngay)
    or exists(select 1 from pg_temp.supa_import_p p left join (select phieu_id,count(*) c from pg_temp.supa_import_t group by phieu_id) t on t.phieu_id=p.id where p.so_cau-p.so_dat<>coalesce(t.c,0))
  then raise exception 'SUPA_ROWS_INVALID'; end if;
  -- Preserve older history; replace detail only for the incoming, fully validated IDs.
  insert into public.supa_phieu select * from pg_temp.supa_import_p
  on conflict(id) do update set bo_ma=excluded.bo_ma,bo_ten=excluded.bo_ten,ngay=excluded.ngay,
    dia_diem=excluded.dia_diem,nguoi_tra_loi=excluded.nguoi_tra_loi,vai_tro=excluded.vai_tro,
    quan_ly=excluded.quan_ly,so_cau=excluded.so_cau,so_dat=excluded.so_dat,ty_le=excluded.ty_le,tep=excluded.tep;
  delete from public.supa_truot t using pg_temp.supa_import_p p where t.phieu_id=p.id;
  insert into public.supa_truot select * from pg_temp.supa_import_t;
  insert into public.nguoi_phu_trach_supa(dia_diem,ten_that,vai_tro,ngay_thay)
    select distinct on(dia_diem) dia_diem,nguoi_tra_loi,vai_tro,ngay from pg_temp.supa_import_p
    where dia_diem is not null and nguoi_tra_loi is not null and upper(vai_tro) like '%QLVH%'
    order by dia_diem,ngay desc,id
    on conflict(dia_diem) do update set ten_that=excluded.ten_that,vai_tro=excluded.vai_tro,ngay_thay=excluded.ngay_thay
    where public.nguoi_phu_trach_supa.ngay_thay is null or excluded.ngay_thay>=public.nguoi_phu_trach_supa.ngay_thay;
  refresh materialized view public.mv_supa;
  select count(*) into matched from public.supa_phieu p join pg_temp.supa_import_p i on i.id=p.id where p.tep=i.tep;
  if matched<>n then raise exception 'SUPA_WRITE_MISMATCH'; end if;
  insert into public.lan_lam_moi(ten,luc,giay) values
    ('supa',clock_timestamp(),extract(epoch from clock_timestamp()-t0)),
    ('supa_raw',received,0)
    on conflict(ten) do update set luc=excluded.luc,giay=excluded.giay;
  insert into public.ingest_run(source,window_start,window_end,rows_written,status,message)
    values('supa_checklist',first_day,last_day,n,'ok','Both files validated; report refreshed; detail rows='||nt);
  delete from public.nlba_supa_stage_v1 where batch=batch_id or created_at<now()-interval '3 days';
  return jsonb_build_object('status','ok','phiếu',n,'detail',nt,'first_day',first_day,'last_day',last_day,'received_at',received);
end $$;
revoke all on function public.nlba_supa_publish_staged_v1(bigint[],integer,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.nlba_supa_publish_staged_v1(bigint[],integer,integer,integer,integer) to service_role;
