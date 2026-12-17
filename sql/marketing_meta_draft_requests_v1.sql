-- Internal requests only. This migration does not call Meta, authorize spending or send messages.
create table public.marketing_meta_draft_requests(
 id uuid primary key default gen_random_uuid(),
 brief_id uuid not null references public.marketing_briefs(id),
 source_revision integer not null,
 option_id text not null,
 approved_by uuid not null,
 ad_account_id text not null default '2786715471566158',
 business_id text not null default '1075106443960133',
 desired_status text not null default 'PAUSED' check(desired_status='PAUSED'),
 state text not null default 'blocked_configuration' check(state in ('blocked_configuration','ready','creating','created_paused','failed','cancelled','review_required')),
 missing_requirements jsonb not null default '[]' check(jsonb_typeof(missing_requirements)='array'),
 snapshot jsonb not null,
 campaign_id text,adset_id text,ad_id text,provider_verified_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(brief_id,source_revision,option_id),
 check(state<>'created_paused' or (campaign_id is not null and adset_id is not null and ad_id is not null and provider_verified_at is not null))
);
alter table public.marketing_meta_draft_requests enable row level security;
revoke all on public.marketing_meta_draft_requests from public,anon,authenticated;
grant select on public.marketing_meta_draft_requests to authenticated;
grant all on public.marketing_meta_draft_requests to service_role;
create policy marketing_meta_draft_read on public.marketing_meta_draft_requests for select to authenticated using(
 auth.uid() is not null and exists(select 1 from public.marketing_briefs b where b.id=brief_id and (b.created_by=auth.uid() or public.cd_vai_tro() in ('duyet','xem')))
);
create or replace function public.marketing_sync_meta_draft_request_v1() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare chosen jsonb;missing jsonb;
begin
 if new.status<>'approved_creative' or new.revision<>old.revision or new.selected_option is distinct from old.selected_option then
  update public.marketing_meta_draft_requests set state=case when state in ('created_paused','creating') then 'review_required' else 'cancelled' end,updated_at=now()
   where brief_id=new.id and state not in ('cancelled','review_required') and (source_revision<>new.revision or option_id is distinct from new.selected_option or new.status<>'approved_creative');
 end if;
 if new.status='approved_creative' and (old.status is distinct from new.status or old.selected_option is distinct from new.selected_option) then
  select x into chosen from jsonb_array_elements(new.options) x where x->>'id'=new.selected_option and (x->>'source_revision')::integer=new.revision;
  if chosen is null or new.approved_by is null then raise exception 'Thiếu phương án đã duyệt đúng phiên bản';end if;
  missing=jsonb_build_array('Kết nối Meta có quyền tạo quảng cáo cho tài khoản 2786715471566158','Xác nhận Page ME School và mã Page','Duyệt mục tiêu quảng cáo, đối tượng/khu vực và nơi nhận đăng ký hoặc tin nhắn','Duyệt trần chi cụ thể; ngân sách trong brief mới là đề nghị','Xác nhận lịch chạy còn hiệu lực trước khi tạo');
  if chosen->>'artifact_type'='video/webm' then missing=missing||jsonb_build_array('Chuẩn bị bản video phù hợp định dạng tải lên Meta; hiện sản phẩm là WebM');end if;
  insert into public.marketing_meta_draft_requests(brief_id,source_revision,option_id,approved_by,missing_requirements,snapshot)
   values(new.id,new.revision,new.selected_option,new.approved_by,missing,jsonb_build_object('brief',new.raw_brief,'extracted',new.extracted,'option',chosen,'desired_status','PAUSED','budget_approved',false,'source_media',new.media_files)) on conflict(brief_id,source_revision,option_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function public.marketing_sync_meta_draft_request_v1() from public,anon,authenticated;
create trigger marketing_sync_meta_draft_request after update on public.marketing_briefs for each row execute function public.marketing_sync_meta_draft_request_v1();
