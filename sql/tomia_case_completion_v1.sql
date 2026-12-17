-- Phase 3: source receipts are writable only by the service import job.
-- Does not infer closure from an absent ticket or a generic Tomia watermark.
create table public.nlba_tomia_case_batch (
 id uuid primary key,captured_at timestamptz,finished_at timestamptz not null default now(),
 complete boolean not null,source_file text not null
);
create table public.nlba_tomia_case_receipt (
 ma_ticket text primary key,campus_code text not null,batch_id uuid not null references public.nlba_tomia_case_batch(id),
 captured_at timestamptz not null,source_status text not null,source_closed_on date,
 received_at timestamptz not null default now()
);
create table public.nlba_tomia_action_completion (
 action_id bigint primary key references public.so_hanh_dong(id),
 ma_ticket text not null,batch_id uuid not null references public.nlba_tomia_case_batch(id),
 closed_on date not null,captured_at timestamptz not null,recorded_at timestamptz not null default now()
);
alter table public.nlba_tomia_case_batch enable row level security;
alter table public.nlba_tomia_case_receipt enable row level security;
alter table public.nlba_tomia_action_completion enable row level security;
create policy case_batch_read on public.nlba_tomia_case_batch for select to authenticated using(auth.email() like '%@meschool.vn');
create policy case_receipt_read on public.nlba_tomia_case_receipt for select to authenticated using(auth.email() like '%@meschool.vn');
create policy case_completion_read on public.nlba_tomia_action_completion for select to authenticated using(auth.email() like '%@meschool.vn');
grant select on public.nlba_tomia_case_batch,public.nlba_tomia_case_receipt,public.nlba_tomia_action_completion to authenticated;
revoke all on public.nlba_tomia_case_batch,public.nlba_tomia_case_receipt,public.nlba_tomia_action_completion from anon;
grant select,insert,update on public.nlba_tomia_case_batch,public.nlba_tomia_case_receipt,public.nlba_tomia_action_completion to service_role;
create or replace function public.nlba_sync_tomia_case_actions(p_id uuid,p_captured_at timestamptz,p_file text,p_complete boolean,p_tickets jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare n integer:=0; r jsonb; receipt public.nlba_tomia_case_receipt; a record; closed boolean; cp text;
begin
 perform pg_advisory_xact_lock(20261217,3);
 if exists(select 1 from public.nlba_tomia_case_batch where id=p_id) then
  return jsonb_build_object('status','already_processed');end if;
 if p_complete and (p_captured_at is null or p_captured_at>clock_timestamp()+interval '5 minutes' or coalesce(p_file,'')='') then raise exception 'Invalid capture';end if;
 if jsonb_typeof(p_tickets) is distinct from 'array' then raise exception 'Ticket array required';end if;
 if jsonb_array_length(p_tickets)<>(select count(distinct x->>'ma_ticket') from jsonb_array_elements(p_tickets) x) then raise exception 'Missing or duplicate ticket code';end if;
 insert into public.nlba_tomia_case_batch(id,captured_at,complete,source_file) values(p_id,p_captured_at,p_complete,p_file);
 if not p_complete or (p_captured_at at time zone 'Asia/Ho_Chi_Minh')::date<>(now() at time zone 'Asia/Ho_Chi_Minh')::date then
  return jsonb_build_object('status','unconfirmed','updated_actions',0);end if;
 for r in select value from jsonb_array_elements(p_tickets) loop
  cp:=public.lib_ma_campus(r->>'ten_truong');
  if cp is null or cp='' or coalesce(r->>'ma_ticket','')='' or coalesce(r->>'trang_thai','')='' then raise exception 'Incomplete ticket identity/status';end if;
  insert into public.nlba_tomia_case_receipt(ma_ticket,campus_code,batch_id,captured_at,source_status,source_closed_on)
   values(r->>'ma_ticket',cp,p_id,p_captured_at,r->>'trang_thai',nullif(r->>'ngay_dong','')::date)
   on conflict(ma_ticket) do update set campus_code=excluded.campus_code,batch_id=excluded.batch_id,captured_at=excluded.captured_at,
    source_status=excluded.source_status,source_closed_on=excluded.source_closed_on,received_at=clock_timestamp()
   where excluded.captured_at>=nlba_tomia_case_receipt.captured_at;
  select * into receipt from public.nlba_tomia_case_receipt where ma_ticket=r->>'ma_ticket' and batch_id=p_id;
  if not found then continue;end if;
  closed:=lower(btrim(receipt.source_status))=any(array['đã đóng','hoàn tất','đã hoàn tất','hoàn thành','đã hoàn thành','closed','resolved']);
  -- Closure needs an explicit source closing date, not a synthesized current time.
  if not closed or receipt.source_closed_on is null or receipt.source_closed_on>(p_captured_at at time zone 'Asia/Ho_Chi_Minh')::date then continue;end if;
  for a in select id from public.so_hanh_dong where loai_ca='campus' and ma_ca=receipt.ma_ticket and campus_code=receipt.campus_code
    and hanh_dong_chinh is distinct from false and trang_thai in ('mo','mot_phan','chua_lam') for update loop
   update public.so_hanh_dong set trang_thai='xong' where id=a.id;
   insert into public.nlba_tomia_action_completion(action_id,ma_ticket,batch_id,closed_on,captured_at)
   values(a.id,receipt.ma_ticket,p_id,receipt.source_closed_on,p_captured_at)
   on conflict(action_id) do nothing;
   insert into public.so_hanh_dong_log(so_hanh_dong_id,loai_su_kien,sau,nguoi_ghi)
   values(a.id,'he_thong_do',jsonb_build_object('event','xong_tu_tomia','batch_id',p_id,'closed_on',receipt.source_closed_on,'captured_at',p_captured_at),'tomia-sync');
   n:=n+1;
  end loop;
 end loop;
 return jsonb_build_object('status','ok','updated_actions',n);
end $$;
revoke all on function public.nlba_sync_tomia_case_actions(uuid,timestamptz,text,boolean,jsonb) from public,anon,authenticated;
grant execute on function public.nlba_sync_tomia_case_actions(uuid,timestamptz,text,boolean,jsonb) to service_role;
