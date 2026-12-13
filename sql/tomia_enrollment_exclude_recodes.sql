-- Exclude recodes without changing attendance history or CRM records.
CREATE OR REPLACE VIEW public.v_nlba_tomia_nhap_hoc_bo_sung WITH (security_invoker=true) AS
WITH candidates AS MATERIALIZED (
         SELECT DISTINCT tomia_diem_danh.ma_tre
           FROM tomia_diem_danh
          WHERE tomia_diem_danh.ma_truong = ANY (ARRAY['MELD'::text, 'memon'::text])
        ), hist AS MATERIALIZED (
         SELECT tomia_diem_danh.ma_tre,
            min(tomia_diem_danh.ngay) AS first_seen,
            min(tomia_diem_danh.ngay) FILTER (WHERE tomia_diem_danh.trang_thai = 'Đi học'::text) AS first_attended
           FROM tomia_diem_danh
          WHERE NULLIF(btrim(tomia_diem_danh.ma_tre), ''::text) IS NOT NULL AND (tomia_diem_danh.ma_tre IN ( SELECT candidates.ma_tre
                   FROM candidates))
          GROUP BY tomia_diem_danh.ma_tre
        ), coverage AS MATERIALIZED (
         SELECT tomia_diem_danh.ma_truong,
            min(tomia_diem_danh.ngay) AS baseline,
            max(tomia_diem_danh.ngay) AS through_date
           FROM tomia_diem_danh
          WHERE tomia_diem_danh.ma_truong = ANY (ARRAY['MELD'::text, 'memon'::text])
          GROUP BY tomia_diem_danh.ma_truong
        ), first_day AS MATERIALIZED (
         SELECT d.ma_tre,
            min(d.ten_tre) AS ten_tre,
            min(d.lop) AS lop,
            min(d.ma_truong) AS ma_truong,
            min(d.ten_truong) AS ten_truong,
            count(DISTINCT d.ma_truong) AS campuses
           FROM tomia_diem_danh d
             JOIN hist h_1 ON h_1.ma_tre = d.ma_tre AND h_1.first_attended = d.ngay
          WHERE d.trang_thai = 'Đi học'::text
          GROUP BY d.ma_tre
        )
 SELECT h.ma_tre,
    f.ten_tre,
    f.lop,
    upper(regexp_replace(f.ten_truong, '^ME (SCHOOL|GREEN) '::text, ''::text)) AS campus,
    h.first_seen,
    h.first_attended AS ngay_nhap_hoc,
    c.baseline,
    c.through_date
   FROM hist h
     JOIN first_day f USING (ma_tre)
     JOIN coverage c ON c.ma_truong = f.ma_truong
  WHERE (upper(regexp_replace(f.ten_truong, '^ME (SCHOOL|GREEN) '::text, ''::text)) = ANY (ARRAY['LINH ĐÀM'::text, 'TÂN THUẬN'::text])) AND f.campuses = 1 AND h.first_seen > c.baseline AND date_trunc('month'::text, h.first_seen::timestamp with time zone) = date_trunc('month'::text, h.first_attended::timestamp with time zone)
 AND NOT EXISTS (
   SELECT 1 FROM public.tomia_diem_danh prior
   WHERE prior.ma_truong = f.ma_truong
     AND prior.ma_tre <> h.ma_tre
     AND prior.ngay < h.first_seen
     AND nullif(btrim(prior.ten_tre),'') IS NOT NULL
     AND lower(regexp_replace(btrim(normalize(prior.ten_tre, NFC)), '\s+', ' ', 'g')) =
         lower(regexp_replace(btrim(normalize(f.ten_tre, NFC)), '\s+', ' ', 'g'))
 );
COMMENT ON VIEW public.v_nlba_tomia_nhap_hoc_bo_sung IS
'Tomia supplemental admissions. Excludes possible recodes: another ID with the same normalized name at the same campus in earlier history. This is a conservative exclusion, not an identity merge. Raw attendance is retained. First attendance remains a proxy, not a confirmed CRM admission date.';