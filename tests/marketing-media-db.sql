begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","email":"hiendo@meschool.vn","role":"authenticated","is_anonymous":false}',true);
do $$ declare v uuid; begin
 insert into public.marketing_briefs(raw_brief,extracted) values ('KIEM THU MEDIA - rollback','{}') returning id into v;
 perform set_config('marketing.test_id',v::text,true);
 perform set_config('marketing.test_path',auth.uid()::text||'/'||v::text||'/'||gen_random_uuid()::text||'.png',true);
 begin update public.marketing_briefs set media_files=jsonb_build_array(jsonb_build_object('path',current_setting('marketing.test_path'),'name','test.png','size',128,'type','image/png','consent',true)) where id=v;raise exception 'unuploaded file accepted';exception when others then if sqlerrm not like '%chưa tải xong%' then raise;end if;end;
end $$;
-- Synthetic object metadata through the uploader role, not a byte upload. Always rolled back.
insert into storage.objects(bucket_id,name,metadata,owner_id) values ('marketing-media',current_setting('marketing.test_path'),'{"size":128,"mimetype":"image/png"}','11111111-1111-4111-8111-111111111111');
set local role authenticated;
do $$ declare r public.marketing_briefs;begin
 update public.marketing_briefs set media_files=jsonb_build_array(jsonb_build_object('path',current_setting('marketing.test_path'),'name','test.png','size',128,'type','image/png','consent',true)) where id=current_setting('marketing.test_id')::uuid returning * into r;
 if r.revision<>2 or jsonb_array_length(r.media_files)<>1 then raise exception 'attach failed';end if;
 begin update public.marketing_briefs set media_files=jsonb_build_array(jsonb_build_object('path',current_setting('marketing.test_path'),'name','test.png','size',128,'type','image/png','consent',false)) where id=r.id;raise exception 'consent missing accepted';exception when others then if sqlerrm not like '%quyền sử dụng%' then raise;end if;end;
 begin update public.marketing_briefs set media_files=jsonb_build_array(jsonb_build_object('path',current_setting('marketing.test_path'),'name','test.png','size',129,'type','image/png','consent',true)) where id=r.id;raise exception 'size mismatch accepted';exception when others then if sqlerrm not like '%Kích thước%' then raise;end if;end;
end $$;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","email":"anvu@meschool.vn","role":"authenticated","is_anonymous":false}',true);
do $$ declare r public.marketing_briefs;begin
 if not exists(select 1 from storage.objects where bucket_id='marketing-media' and name=current_setting('marketing.test_path')) then raise exception 'reviewer cannot read asset';end if;
 update public.marketing_briefs set status='waiting_connections' where id=current_setting('marketing.test_id')::uuid returning * into r;
 if r.status<>'waiting_connections' or r.media_folder_url<>'' then raise exception 'approval without SharePoint failed';end if;
 update public.marketing_briefs set media_files='[]' where id=r.id returning * into r;
 if r.status<>'pending_brief' or r.approved_at is not null or r.revision<>3 then raise exception 'media removal must invalidate approval';end if;
 if jsonb_array_length(r.history->-1->'media_files')<>1 then raise exception 'old media snapshot missing';end if;
end $$;
select set_config('request.jwt.claims','{"sub":"33333333-3333-4333-8333-333333333333","email":"stranger@meschool.vn","role":"authenticated","is_anonymous":false}',true);
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='marketing-media' and name=current_setting('marketing.test_path')) then raise exception 'unrelated user read private file';end if;
 begin insert into storage.objects(bucket_id,name) values ('marketing-media',auth.uid()::text||'/'||current_setting('marketing.test_id')||'/'||gen_random_uuid()::text||'.png');raise exception 'unrelated user uploaded to another brief';exception when insufficient_privilege then null;end;
end $$;
set local role anon;
do $$ begin if exists(select 1 from storage.objects where bucket_id='marketing-media') then raise exception 'anon can list Marketing media';end if;end $$;
rollback;
