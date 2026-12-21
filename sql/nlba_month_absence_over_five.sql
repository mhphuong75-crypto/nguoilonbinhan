CREATE OR REPLACE VIEW public.v_nlba_nghi_phep_thang WITH (security_invoker=true) AS
WITH p AS (
 SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS hom_nay,
 date_trunc('month', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS dau_thang
), d AS MATERIALIZED (
 SELECT a.* FROM public.tomia_diem_danh a CROSS JOIN p
 WHERE a.ngay BETWEEN p.dau_thang AND p.hom_nay
 AND extract(isodow FROM a.ngay)<=5
), days AS (
 SELECT ma_truong,ngay,dense_rank() OVER(PARTITION BY ma_truong ORDER BY ngay) AS k
 FROM (SELECT DISTINCT ma_truong,ngay FROM d) x
), abs AS (
 SELECT d.*,days.k-row_number() OVER(PARTITION BY d.ma_truong,d.ma_tre ORDER BY d.ngay) AS g
 FROM d JOIN days USING(ma_truong,ngay)
 WHERE d.trang_thai='Vắng' AND lower(trim(d.ly_do))='có phép'
), episodes AS (
 SELECT ma_truong,ma_tre,max(ten_tre) AS ten_tre,max(ten_truong) AS ten_truong,max(lop) AS lop,
 min(ngay) AS tu_ngay,max(ngay) AS den_ngay,count(*)::int AS so_buoi
 FROM abs GROUP BY ma_truong,ma_tre,g
), latest AS (
 SELECT DISTINCT ON(ma_truong,ma_tre) * FROM episodes ORDER BY ma_truong,ma_tre,den_ngay DESC
), school AS (
 SELECT ma_truong,max(ngay) AS moc_diem_danh FROM d GROUP BY ma_truong
), own AS (
 SELECT ma_truong,ma_tre,max(ngay) AS ngay_cuoi,
 (array_agg(trang_thai ORDER BY ngay DESC))[1] AS trang_thai_cuoi FROM d GROUP BY ma_truong,ma_tre
), sync AS (
 SELECT max(lan_cuoi) AS dong_bo_luc FROM public.v_tuoi_du_lieu WHERE nguon='Tomia'
), audit AS (
 SELECT r.*,public.chuan_campus(r.ten_truong) AS campus,s.moc_diem_danh,o.ngay_cuoi,o.trang_thai_cuoi,
 p.dau_thang,p.hom_nay,sync.dong_bo_luc,
 (SELECT min(x.ngay) FROM d x WHERE x.ma_truong=r.ma_truong AND x.ma_tre=r.ma_tre AND x.ngay>r.den_ngay AND x.trang_thai IN ('Đi học','Về muộn')) AS ngay_hoc_lai,
 (SELECT string_agg(DISTINCT x.ma_tre,', ' ORDER BY x.ma_tre) FROM d x WHERE x.ma_truong=r.ma_truong AND x.ma_tre<>r.ma_tre AND x.ngay>=r.den_ngay AND lower(trim(x.ten_tre))=lower(trim(r.ten_tre))) AS ma_can_doi_soat,
 EXISTS(SELECT 1 FROM public.tomia_archived a WHERE trim(a.ma_tre)=trim(r.ma_tre)) AS luu_tru
 FROM latest r JOIN school s USING(ma_truong) JOIN own o USING(ma_truong,ma_tre)
 CROSS JOIN p CROSS JOIN sync WHERE r.so_buoi>5
)
SELECT *,CASE
 WHEN ngay_hoc_lai IS NOT NULL THEN 'da_di_hoc_lai'
 WHEN luu_tru THEN 'luu_tru'
 WHEN ma_can_doi_soat IS NOT NULL THEN 'can_doi_soat_ma'
 WHEN dong_bo_luc IS NULL OR (dong_bo_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date<>hom_nay THEN 'chua_du_du_lieu'
 WHEN moc_diem_danh < CASE WHEN extract(isodow FROM hom_nay)=7 THEN hom_nay-2 WHEN extract(isodow FROM hom_nay)=6 THEN hom_nay-1 ELSE hom_nay END THEN 'chua_du_du_lieu'
 WHEN ngay_cuoi<>moc_diem_danh OR den_ngay<>moc_diem_danh OR trang_thai_cuoi<>'Vắng' THEN 'chua_du_du_lieu'
 ELSE 'chua_di_hoc_lai' END AS ket_qua
FROM audit;
GRANT SELECT ON public.v_nlba_nghi_phep_thang TO authenticated;