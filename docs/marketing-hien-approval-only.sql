insert into public.marketing_ai_roles(user_id,role) select id,'creative' from auth.users where lower(email)='hiendo@meschool.vn' and email_confirmed_at is not null on conflict do nothing;
CREATE OR REPLACE FUNCTION public.marketing_brief_guard_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare reviewer boolean := ((auth.uid() is not null and lower(coalesce(auth.jwt()->>'email',''))='anvu@meschool.vn' and public.cd_vai_tro()='duyet') or (auth.uid() is not null and lower(coalesce(auth.jwt()->>'email',''))='hiendo@meschool.vn' and exists(select 1 from public.marketing_ai_roles ar where ar.user_id=auth.uid() and ar.role='creative'))); f jsonb; object_size bigint; object_mime text; total_bytes bigint := 0;
begin
 if current_user in ('postgres','service_role') then
  if new.status='options_ready' and (jsonb_array_length(new.options) not between 2 and 3 or exists(
   select 1 from jsonb_array_elements(new.options) x where coalesce(x->>'id','')='' or coalesce(x->>'title','')='' or coalesce(x->>'caption','')='' or coalesce(x->>'render_url','') !~ '^https://' or coalesce((x->>'source_revision')::integer,0)<>new.revision or x->>'media_approved' is distinct from 'true'
  )) then raise exception 'Cần 2–3 sản phẩm thực có nguồn media đã duyệt và đúng phiên bản brief'; end if;
  new.updated_at=now(); return new;
 end if;
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Cần đăng nhập tài khoản được cấp quyền'; end if;
 if tg_op='INSERT' then
  new.media_files='[]'::jsonb;
  new.status='pending_brief';new.revision=1;new.options='[]';new.selected_option=null;new.approved_by=null;new.approved_at=null;new.history='[]';new.created_at=now();new.updated_at=now();return new;
 end if;
 if auth.uid()<>old.created_by and lower(coalesce(auth.jwt()->>'email',''))='hiendo@meschool.vn' and (to_jsonb(new)-array['status','selected_option','revision_note']) is distinct from (to_jsonb(old)-array['status','selected_option','revision_note']) then raise exception 'Quyền duyệt không cho sửa brief hoặc tư liệu của người khác';end if;
 if new.media_files is distinct from old.media_files or new.status='waiting_connections' then
  if jsonb_typeof(new.media_files) is distinct from 'array' or jsonb_array_length(new.media_files)>20 then raise exception 'Tối đa 20 file cho mỗi brief';end if;
  if (select count(*) from jsonb_array_elements(new.media_files))<>(select count(distinct x->>'path') from jsonb_array_elements(new.media_files) x) then raise exception 'Danh sách file bị trùng';end if;
  for f in select * from jsonb_array_elements(new.media_files) loop
   if jsonb_typeof(f) is distinct from 'object' or coalesce(f->>'name','')='' or length(f->>'name')>255 or f->>'consent' is distinct from 'true' then raise exception 'File thiếu tên hoặc xác nhận quyền sử dụng';end if;
   if split_part(f->>'path','/',2)<>new.id::text or coalesce(f->>'path','') !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|mp4|mov|webm)$' then raise exception 'File không thuộc brief này';end if;
   select coalesce((metadata->>'size')::bigint,0),metadata->>'mimetype' into object_size,object_mime from storage.objects where bucket_id='marketing-media' and name=f->>'path';
   if not found then raise exception 'File chưa tải xong hoặc bạn không có quyền đọc';end if;
   if object_size<1 or object_size>52428800 or object_size<>coalesce((f->>'size')::bigint,0) then raise exception 'Kích thước file không hợp lệ, tối đa 50 MB/file';end if;
   if object_mime is null or object_mime not in ('image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm') or object_mime is distinct from f->>'type' then raise exception 'Định dạng file không được hỗ trợ';end if;
   total_bytes=total_bytes+object_size;
  end loop;
  if total_bytes>262144000 then raise exception 'Tổng tài nguyên vượt 250 MB cho một brief';end if;
 end if;
 if new.id<>old.id or new.created_by<>old.created_by or new.created_at<>old.created_at then raise exception 'Không đổi chủ sở hữu hồ sơ'; end if;
 if new.options is distinct from old.options then raise exception 'Chỉ bộ tạo sản phẩm được cập nhật phương án'; end if;
 new.history=old.history;new.revision=old.revision;new.updated_at=now();
 if new.raw_brief is distinct from old.raw_brief or new.media_folder_url is distinct from old.media_folder_url or new.extracted is distinct from old.extracted or new.media_files is distinct from old.media_files then
  new.revision=old.revision+1;new.status='pending_brief';new.options='[]';new.selected_option=null;new.approved_by=null;new.approved_at=null;
  new.history=old.history||jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'action','revise_brief','revision',old.revision,'raw_brief',old.raw_brief,'status',old.status,'media_files',old.media_files));return new;
 end if;
 if not reviewer then raise exception 'Cần tài khoản được cấp quyền duyệt nội dung';end if;
 new.approved_by=old.approved_by;new.approved_at=old.approved_at;
 if new.status='waiting_connections' and old.status='pending_brief' then
  if coalesce(new.media_folder_url,'') !~ '^https://' and jsonb_array_length(new.media_files)=0 then raise exception 'Cần tải ảnh/video hoặc cung cấp link thư mục media HTTPS';end if;
  new.approved_by=auth.uid();new.approved_at=now();new.selected_option=null;new.options='[]'::jsonb;
 elsif new.status='approved_creative' and old.status='options_ready' then
  if old.approved_by is null or jsonb_array_length(old.options) not between 2 and 3 or exists(select 1 from jsonb_array_elements(old.options) x where coalesce(x->>'id','')='' or coalesce(x->>'title','')='' or coalesce(x->>'caption','')='' or coalesce(x->>'render_url','') !~ '^https://' or coalesce((x->>'source_revision')::integer,0)<>old.revision or x->>'media_approved' is distinct from 'true' or jsonb_typeof(x->'plan') is distinct from 'object') then raise exception 'Cần duyệt brief trước và có 2–3 phương án đúng phiên bản'; end if;
  if new.selected_option is null or not exists(select 1 from jsonb_array_elements(old.options) x where x->>'id'=new.selected_option) then raise exception 'Phải chọn phương án đã tạo';end if;
 elsif new.status='changes_requested' and old.status in ('options_ready','waiting_connections','approved_creative','changes_requested') then
  if length(trim(new.revision_note))<3 then raise exception 'Cần ghi yêu cầu chỉnh';end if;
  new.selected_option=null;
 else raise exception 'Chuyển trạng thái không hợp lệ hoặc hồ sơ đã thay đổi';end if;
 new.history=old.history||jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'action',new.status,'revision',new.revision,'option',new.selected_option,'note',new.revision_note,'previous_options',case when new.options is distinct from old.options then old.options else '[]'::jsonb end));
 return new;
end $function$
;
alter policy marketing_briefs_update on public.marketing_briefs using (auth.uid() is not null and (created_by=auth.uid() or (lower(coalesce(auth.jwt()->>'email',''))='anvu@meschool.vn' and public.cd_vai_tro()='duyet') or (auth.uid() is not null and lower(coalesce(auth.jwt()->>'email',''))='hiendo@meschool.vn' and exists(select 1 from public.marketing_ai_roles ar where ar.user_id=auth.uid() and ar.role='creative')))) with check (auth.uid() is not null and (created_by=auth.uid() or (lower(coalesce(auth.jwt()->>'email',''))='anvu@meschool.vn' and public.cd_vai_tro()='duyet') or (auth.uid() is not null and lower(coalesce(auth.jwt()->>'email',''))='hiendo@meschool.vn' and exists(select 1 from public.marketing_ai_roles ar where ar.user_id=auth.uid() and ar.role='creative'))));