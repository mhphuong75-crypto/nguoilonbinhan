-- Read-only fixture: expected alias=can_doi_soat_ma, archived=luu_tru, returned=da_di_hoc_lai, six=chua_di_hoc_lai, stale=chua_du_du_lieu. Five and month-boundary must be absent.
WITH fixture(ngay,ma_tre,ma_truong,ten_truong,ten_tre,lop,trang_thai,ly_do) AS (VALUES ('2026-12-14'::date,'six','C','Test Campus','Six','Test Class','Vắng','Có phép'),('2026-12-15'::date,'six','C','Test Campus','Six','Test Class','Vắng','Có phép'),('2026-12-16'::date,'six','C','Test Campus','Six','Test Class','Vắng','Có phép'),('2026-12-17'::date,'six','C','Test Campus','Six','Test Class','Vắng','Có phép'),('2026-12-18'::date,'six','C','Test Campus','Six','Test Class','Vắng','Có phép'),('2026-12-21'::date,'six','C','Test Campus','Six','Test Class','Vắng','Có phép'),('2026-12-15'::date,'five','C','Test Campus','Five','Test Class','Vắng','Có phép'),('2026-12-16'::date,'five','C','Test Campus','Five','Test Class','Vắng','Có phép'),('2026-12-17'::date,'five','C','Test Campus','Five','Test Class','Vắng','Có phép'),('2026-12-18'::date,'five','C','Test Campus','Five','Test Class','Vắng','Có phép'),('2026-12-21'::date,'five','C','Test Campus','Five','Test Class','Vắng','Có phép'),('2026-12-04'::date,'returned','C','Test Campus','Returned','Test Class','Vắng','Có phép'),('2026-12-07'::date,'returned','C','Test Campus','Returned','Test Class','Vắng','Có phép'),('2026-12-08'::date,'returned','C','Test Campus','Returned','Test Class','Vắng','Có phép'),('2026-12-09'::date,'returned','C','Test Campus','Returned','Test Class','Vắng','Có phép'),('2026-12-10'::date,'returned','C','Test Campus','Returned','Test Class','Vắng','Có phép'),('2026-12-11'::date,'returned','C','Test Campus','Returned','Test Class','Vắng','Có phép'),('2026-12-14'::date,'returned','C','Test Campus','Returned','Test Class','Đi học','Có phép'),('2026-12-21'::date,'returned','C','Test Campus','Returned','Test Class','Đi học','Có phép'),('2026-12-08'::date,'stale','C','Test Campus','Stale','Test Class','Vắng','Có phép'),('2026-12-09'::date,'stale','C','Test Campus','Stale','Test Class','Vắng','Có phép'),('2026-12-10'::date,'stale','C','Test Campus','Stale','Test Class','Vắng','Có phép'),('2026-12-11'::date,'stale','C','Test Campus','Stale','Test Class','Vắng','Có phép'),('2026-12-14'::date,'stale','C','Test Campus','Stale','Test Class','Vắng','Có phép'),('2026-12-15'::date,'stale','C','Test Campus','Stale','Test Class','Vắng','Có phép'),('2026-12-14'::date,'alias','C','Test Campus','Same Name','Test Class','Vắng','Có phép'),('2026-12-15'::date,'alias','C','Test Campus','Same Name','Test Class','Vắng','Có phép'),('2026-12-16'::date,'alias','C','Test Campus','Same Name','Test Class','Vắng','Có phép'),('2026-12-17'::date,'alias','C','Test Campus','Same Name','Test Class','Vắng','Có phép'),('2026-12-18'::date,'alias','C','Test Campus','Same Name','Test Class','Vắng','Có phép'),('2026-12-21'::date,'alias','C','Test Campus','Same Name','Test Class','Vắng','Có phép'),('2026-12-21'::date,'aliasNew','C','Test Campus','Same Name','Test Class','Đi học','Có phép'),('2026-12-14'::date,'archived','C','Test Campus','Archived','Test Class','Vắng','Có phép'),('2026-12-15'::date,'archived','C','Test Campus','Archived','Test Class','Vắng','Có phép'),('2026-12-16'::date,'archived','C','Test Campus','Archived','Test Class','Vắng','Có phép'),('2026-12-17'::date,'archived','C','Test Campus','Archived','Test Class','Vắng','Có phép'),('2026-12-18'::date,'archived','C','Test Campus','Archived','Test Class','Vắng','Có phép'),('2026-12-21'::date,'archived','C','Test Campus','Archived','Test Class','Vắng','Có phép'),('2026-12-01'::date,'boundary','C','Test Campus','Boundary','Test Class','Vắng','Có phép'),('2026-12-02'::date,'boundary','C','Test Campus','Boundary','Test Class','Vắng','Có phép'),('2026-12-03'::date,'boundary','C','Test Campus','Boundary','Test Class','Vắng','Có phép'),('2026-12-04'::date,'boundary','C','Test Campus','Boundary','Test Class','Vắng','Có phép'),('2026-11-30'::date,'boundary','C','Test Campus','Boundary','Test Class','Vắng','Có phép')), fake_archived(ma_tre) AS (VALUES ('archived')), fake_sync(nguon,moc) AS (VALUES ('tomia','2026-12-21T02:52:00Z'::timestamptz)), p AS (
 SELECT date '2026-12-21' AS hom_nay,
 date '2026-12-01' AS dau_thang
), d AS MATERIALIZED (
 SELECT a.* FROM fixture a CROSS JOIN p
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
 SELECT max(moc) AS dong_bo_luc FROM fake_sync WHERE nguon='tomia'
), audit AS (
 SELECT r.*,public.chuan_campus(r.ten_truong) AS campus,s.moc_diem_danh,o.ngay_cuoi,o.trang_thai_cuoi,
 p.dau_thang,p.hom_nay,sync.dong_bo_luc,
 (SELECT min(x.ngay) FROM d x WHERE x.ma_truong=r.ma_truong AND x.ma_tre=r.ma_tre AND x.ngay>r.den_ngay AND x.trang_thai IN ('Đi học','Về muộn')) AS ngay_hoc_lai,
 (SELECT string_agg(DISTINCT x.ma_tre,', ' ORDER BY x.ma_tre) FROM d x WHERE x.ma_truong=r.ma_truong AND x.ma_tre<>r.ma_tre AND x.ngay>=r.den_ngay AND lower(trim(x.ten_tre))=lower(trim(r.ten_tre))) AS ma_can_doi_soat,
 EXISTS(SELECT 1 FROM fake_archived a WHERE trim(a.ma_tre)=trim(r.ma_tre)) AS luu_tru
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
