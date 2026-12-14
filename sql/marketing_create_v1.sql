-- Marketing brief/Create pilot. No calls to Meta; no ad activation capability.
create table if not exists public.marketing_briefs (
 id uuid primary key default gen_random_uuid(),
 revision integer not null default 1 check(revision>0),
 raw_brief text not null check(length(trim(raw_brief)) between 10 and 20000),
 media_folder_url text not null default '' check(length(media_folder_url)<=3000),
 extracted jsonb not null default '{}'::jsonb check(jsonb_typeof(extracted)='object'),
 status text not null default 'pending_brief' check(status in ('pending_brief','waiting_connections','generating','options_ready','changes_requested','approved_creative')),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 approved_by uuid, approved_at timestamptz,
 options jsonb not null default '[]'::jsonb check(jsonb_typeof(options)='array'),
 selected_option text, revision_note text not null default '',
 history jsonb not null default '[]'::jsonb
);
alter table public.marketing_briefs enable row level security;
revoke all on public.marketing_briefs from anon,authenticated;
grant select,insert,update on public.marketing_briefs to authenticated;
grant all on public.marketing_briefs to service_role;
create policy marketing_briefs_read on public.marketing_briefs for select to authenticated using (
 auth.uid() is not null and (created_by=auth.uid() or public.cd_vai_tro() in ('duyet','xem'))
);
create policy marketing_briefs_insert on public.marketing_briefs for insert to authenticated with check (
 auth.uid() is not null and created_by=auth.uid() and coalesce((auth.jwt()->>'is_anonymous')::boolean,false)=false
 and (lower(auth.jwt()->>'email') like '%@meschool.vn' or public.cd_vai_tro() in ('duyet','xem'))
);
create policy marketing_briefs_update on public.marketing_briefs for update to authenticated using (
 auth.uid() is not null and (created_by=auth.uid() or lower(auth.jwt()->>'email')='anvu@meschool.vn' and public.cd_vai_tro()='duyet')
) with check (
 auth.uid() is not null and (created_by=auth.uid() or lower(auth.jwt()->>'email')='anvu@meschool.vn' and public.cd_vai_tro()='duyet')
);
create or replace function public.marketing_brief_guard_v1() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare reviewer boolean := auth.uid() is not null and lower(coalesce(auth.jwt()->>'email',''))='anvu@meschool.vn' and public.cd_vai_tro()='duyet';
begin
 if current_user in ('postgres','service_role') then
  if new.status='options_ready' and (jsonb_array_length(new.options) not between 2 and 3 or exists(
   select 1 from jsonb_array_elements(new.options) x where coalesce(x->>'id','')='' or coalesce(x->>'title','')='' or coalesce(x->>'caption','')='' or coalesce(x->>'render_url','') !~ '^https://' or coalesce((x->>'source_revision')::integer,0)<>new.revision or x->>'media_approved' is distinct from 'true'
  )) then raise exception 'Cần 2–3 sản phẩm thực có nguồn media đã duyệt và đúng phiên bản brief'; end if;
  new.updated_at=now(); return new;
 end if;
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Cần đăng nhập tài khoản được cấp quyền'; end if;
 if tg_op='INSERT' then
  new.status='pending_brief';new.revision=1;new.options='[]';new.selected_option=null;new.approved_by=null;new.approved_at=null;new.history='[]';new.created_at=now();new.updated_at=now();return new;
 end if;
 if new.id<>old.id or new.created_by<>old.created_by or new.created_at<>old.created_at then raise exception 'Không đổi chủ sở hữu hồ sơ'; end if;
 if new.options is distinct from old.options then raise exception 'Chỉ bộ tạo sản phẩm được cập nhật phương án'; end if;
 new.history=old.history;new.revision=old.revision;new.updated_at=now();
 if new.raw_brief is distinct from old.raw_brief or new.media_folder_url is distinct from old.media_folder_url or new.extracted is distinct from old.extracted then
  new.revision=old.revision+1;new.status='pending_brief';new.options='[]';new.selected_option=null;new.approved_by=null;new.approved_at=null;
  new.history=old.history||jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'action','revise_brief','revision',old.revision,'raw_brief',old.raw_brief,'status',old.status));return new;
 end if;
 if not reviewer then raise exception 'An Vũ là người duyệt nội dung';end if;
 new.approved_by=old.approved_by;new.approved_at=old.approved_at;
 if new.status='waiting_connections' and old.status='pending_brief' then
  if coalesce(new.media_folder_url,'') !~ '^https://' then raise exception 'Thiếu link thư mục media HTTPS';end if;
  new.approved_by=auth.uid();new.approved_at=now();new.selected_option=null;
 elsif new.status='approved_creative' and old.status='options_ready' then
  if new.selected_option is null or not exists(select 1 from jsonb_array_elements(old.options) x where x->>'id'=new.selected_option) then raise exception 'Phải chọn phương án đã tạo';end if;
 elsif new.status='changes_requested' and old.status in ('options_ready','approved_creative') then
  if length(trim(new.revision_note))<3 then raise exception 'Cần ghi yêu cầu chỉnh';end if;
  new.selected_option=null;
 else raise exception 'Chuyển trạng thái không hợp lệ hoặc hồ sơ đã thay đổi';end if;
 new.history=old.history||jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'action',new.status,'revision',new.revision,'option',new.selected_option,'note',new.revision_note));
 return new;
end $$;
revoke all on function public.marketing_brief_guard_v1() from public,anon,authenticated;
create trigger marketing_brief_guard before insert or update on public.marketing_briefs for each row execute function public.marketing_brief_guard_v1();
