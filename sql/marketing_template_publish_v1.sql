-- Narrow authenticated RPC: publish draft artifacts only, never approve content or activate ads.
create or replace function public.marketing_publish_template_options_v1(p_id uuid,p_revision integer,p_expected_updated timestamptz,p_options jsonb) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare b public.marketing_briefs; x jsonb; f jsonb; mime text; bytes bigint; seen text[]:=array[]::text[];
begin
 if auth.uid() is null or lower(coalesce(auth.jwt()->>'email',''))<>'anvu@meschool.vn' or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or public.cd_vai_tro() is distinct from 'duyet' then raise exception 'Chỉ An Vũ được Create';end if;
 select * into b from public.marketing_briefs where id=p_id for update;
 if not found or b.revision<>p_revision or b.updated_at<>p_expected_updated or b.status not in ('waiting_connections','changes_requested') or b.approved_by is null then raise exception 'Brief chưa duyệt hoặc đã thay đổi; tải lại hồ sơ';end if;
 if jsonb_array_length(b.media_files)=0 or exists(select 1 from jsonb_array_elements(b.media_files) src where src->>'consent' is distinct from 'true') then raise exception 'Cần tư liệu thật được phép sử dụng';end if;
 if jsonb_typeof(p_options) is distinct from 'array' or jsonb_array_length(p_options) not between 2 and 3 then raise exception 'Cần 2–3 phương án';end if;
 for x in select * from jsonb_array_elements(p_options) loop
  if coalesce(x->>'id','') !~ '^[0-9a-f-]{36}$' or x->>'id'=any(seen) or coalesce(x->>'title','')='' or coalesce(x->>'caption','')='' or length(x->>'caption')>10000 or coalesce((x->>'source_revision')::int,0)<>b.revision or x->>'media_approved' is distinct from 'true' or jsonb_typeof(x->'plan') is distinct from 'object' then raise exception 'Phương án chưa đủ thông tin';end if;
  seen=array_append(seen,x->>'id');
  if x->>'artifact_path' not in (auth.uid()::text||'/'||b.id::text||'/'||(x->>'id')||'.png',auth.uid()::text||'/'||b.id::text||'/'||(x->>'id')||'.webm') or x->>'render_url' is distinct from 'https://mhphuong75-crypto.github.io/nguoilonbinhan/marketing-render.html?brief='||b.id::text||'&option='||(x->>'id') then raise exception 'Đường dẫn sản phẩm không hợp lệ';end if;
  select (metadata->>'size')::bigint,metadata->>'mimetype' into bytes,mime from storage.objects where bucket_id='marketing-media' and name=x->>'artifact_path';
  if not found or bytes<1 or bytes>52428800 or mime not in ('image/png','video/webm') or mime is distinct from x->>'artifact_type' then raise exception 'Sản phẩm chưa được tải lên đúng định dạng';end if;
  if jsonb_typeof(x->'source_paths') is distinct from 'array' or jsonb_array_length(x->'source_paths')=0 then raise exception 'Thiếu nguồn ảnh/video';end if;
  for f in select * from jsonb_array_elements(x->'source_paths') loop
   if not exists(select 1 from jsonb_array_elements(b.media_files) m where m->>'path'=f#>>'{}' and m->>'consent'='true') then raise exception 'Nguồn không thuộc brief';end if;
  end loop;
 end loop;
 update public.marketing_briefs set options=p_options,status='options_ready',selected_option=null,history=b.history||jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'action','create_real_media_templates','revision',b.revision,'previous_options',b.options)) where id=b.id;
end $$;
revoke all on function public.marketing_publish_template_options_v1(uuid,integer,timestamptz,jsonb) from public,anon;
grant execute on function public.marketing_publish_template_options_v1(uuid,integer,timestamptz,jsonb) to authenticated;
