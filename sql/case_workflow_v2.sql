-- Preserve existing RLS and grants; no new permissions or changes to source records.
alter table public.so_hanh_dong add column if not exists chuyen_hang_ngay_luc timestamptz;
create or replace function public.trg_so_hd_khoa_cot() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare toi text:=lower(coalesce(auth.email(),''));
begin
 if tg_op='INSERT' then
  new.tao_luc:=now();new.nguoi_tao:=coalesce(auth.email(),new.nguoi_tao);
  new.trang_thai:='mo';new.xong_luc:=null;
  new.xac_nhan_luc:=case when toi<>'' and lower(coalesce(new.nguoi_nhan,''))=toi then now() else null end;
  if new.chuyen_hang_ngay_luc is not null then new.chuyen_hang_ngay_luc:=now();end if;
  return new;
 end if;
 new.id:=old.id;new.tao_luc:=old.tao_luc;new.nguoi_tao:=old.nguoi_tao;
 new.loai_ca:=old.loai_ca;new.ma_ca:=old.ma_ca;new.campus_code:=old.campus_code;
 new.ma_luat:=old.ma_luat;new.anh_chup_bang_chung:=old.anh_chup_bang_chung;new.nguon_du_lieu_tuoi:=old.nguon_du_lieu_tuoi;
 new.ma_goc_goi_y:=old.ma_goc_goi_y;new.phien_ban:=old.phien_ban;
 if new.trang_thai is distinct from old.trang_thai then new.xong_luc:=case when new.trang_thai='xong' then now() else null end;
 else new.xong_luc:=old.xong_luc;end if;
 if lower(coalesce(new.nguoi_nhan,'')) is distinct from lower(coalesce(old.nguoi_nhan,'')) then
  new.xac_nhan_luc:=case when toi<>'' and lower(coalesce(new.nguoi_nhan,''))=toi then now() else null end;
 elsif old.xac_nhan_luc is null and toi<>'' and lower(coalesce(old.nguoi_nhan,''))=toi then new.xac_nhan_luc:=now();
 else new.xac_nhan_luc:=old.xac_nhan_luc;end if;
 if old.chuyen_hang_ngay_luc is not null then new.chuyen_hang_ngay_luc:=old.chuyen_hang_ngay_luc;
 elsif new.chuyen_hang_ngay_luc is not null then new.chuyen_hang_ngay_luc:=now();end if;
 return new;
end $$;
create or replace function public.trg_so_hd_nhat_ky() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
 if tg_op='INSERT' then
  insert into so_hanh_dong_log(so_hanh_dong_id,loai_su_kien,sau) values(new.id,'tao',to_jsonb(new));
  if new.xac_nhan_luc is not null then
   insert into so_hanh_dong_log(so_hanh_dong_id,loai_su_kien,sau) values(new.id,'nhan_viec',to_jsonb(new.nguoi_nhan));end if;
  return new;
 end if;
 if old.vai_tro_nhan is distinct from new.vai_tro_nhan then
  insert into so_hanh_dong_log(so_hanh_dong_id,loai_su_kien,truoc,sau,nguoi_ghi)
  values(new.id,'ghi_ket_qua',jsonb_build_object('event','doi_vai_tro','role',old.vai_tro_nhan),jsonb_build_object('event','doi_vai_tro','role',new.vai_tro_nhan),auth.email());end if;
 if old.chuyen_hang_ngay_luc is null and new.chuyen_hang_ngay_luc is not null then
  insert into so_hanh_dong_log(so_hanh_dong_id,loai_su_kien,truoc,sau,nguoi_ghi)
  values(new.id,'ghi_ket_qua',jsonb_build_object('event','chuyen_hang_ngay','at',old.chuyen_hang_ngay_luc),jsonb_build_object('event','chuyen_hang_ngay','at',new.chuyen_hang_ngay_luc),auth.email());end if;
 if old.han_luc is distinct from new.han_luc then
  insert into so_hanh_dong_log(so_hanh_dong_id,loai_su_kien,truoc,sau) values(new.id,'doi_han',to_jsonb(old.han_luc),to_jsonb(new.han_luc));end if;
 if old.nguoi_nhan is distinct from new.nguoi_nhan then
  insert into so_hanh_dong_log(so_hanh_dong_id,loai_su_kien,truoc,sau) values(new.id,'doi_nguoi',to_jsonb(old.nguoi_nhan),to_jsonb(new.nguoi_nhan));end if;
 if old.xac_nhan_luc is null and new.xac_nhan_luc is not null then
  insert into so_hanh_dong_log(so_hanh_dong_id,loai_su_kien,sau) values(new.id,'nhan_viec',to_jsonb(new.nguoi_nhan));end if;
 if old.trang_thai is distinct from new.trang_thai then
  insert into so_hanh_dong_log(so_hanh_dong_id,loai_su_kien,truoc,sau) values(new.id,'doi_trang_thai',to_jsonb(old.trang_thai),to_jsonb(new.trang_thai));end if;
 return new;
end $$;
