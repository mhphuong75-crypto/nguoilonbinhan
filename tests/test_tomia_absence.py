import copy
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
import openpyxl
os.environ.setdefault('SUPABASE_URL','https://example.invalid')
os.environ.setdefault('SUPABASE_KEY','test-only')
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import tomia_absence as app

class AbsenceImportTests(unittest.TestCase):
    def workbook(self):
        wb=openpyxl.Workbook();s=wb.active;s.title='Tổng hợp'
        caption='Đơn có thời gian nghỉ trong hoặc giao với 01/12/2026 - 08/12/2026  ·  Trạng thái đơn: Tất cả  ·  Xuất lúc 12:06 08/12/2026'
        s.append(['Title']);s.append([caption]);s.append(['Mã trường','Lớp','Tổng đơn'])
        self.headers=['STT','ID đơn','Mã trẻ','Họ tên trẻ','Lớp','Nghỉ từ ngày','Nghỉ đến ngày','Số ngày','Thời gian gửi','Trạng thái','Số ngày hoàn phí']
        for i,school in enumerate(app.SCHOOLS):
            sheet=wb.create_sheet(school);sheet.append(['Title']);sheet.append([caption]);sheet.append(self.headers)
            if i==0:sheet.append([1,1,'TEST','Học sinh kiểm thử','Lớp kiểm thử','2026-12-07','2026-12-08',2,'2026-12-02 10:00:00','Đã xác nhận',1])
            s.append([school,'Cả trường',1 if i==0 else 0])
        return wb
    def test_complete_with_optional_source_refund(self):
        s=app.parse_workbook(self.workbook());self.assertEqual(s['total_records'],1);self.assertEqual(len(s['schools']),15);self.assertEqual(s['records'][0]['source_refund_days'],1)
    def test_missing_school(self):
        w=self.workbook();del w['MELD'];self.assertRaises(ValueError,app.parse_workbook,w)
    def test_duplicate_id(self):
        w=self.workbook();w['MEBITIS'].append(list(w['MEBITIS'].values)[3]);self.assertRaises(ValueError,app.parse_workbook,w)
    def test_summary_mismatch(self):
        w=self.workbook();w['Tổng hợp']['C4']=2;self.assertRaises(ValueError,app.parse_workbook,w)
    def test_bad_date(self):
        w=self.workbook();w['MEBITIS']['F4']='2026-02-30';self.assertRaises(ValueError,app.parse_workbook,w)
    def test_filtered_export_rejected(self):
        w=self.workbook();w['Tổng hợp']['A2']=w['Tổng hợp']['A2'].value.replace('Tất cả','Đã xác nhận');self.assertRaises(ValueError,app.parse_workbook,w)
    def test_stale_snapshot_retained(self):
        s=app.parse_workbook(self.workbook());old={**s,'exported_ui':'2026-12-08 13:00'}
        with patch.object(app,'latest',return_value=old),patch.object(app,'request') as request:
            self.assertFalse(app.store_snapshot(s));request.assert_not_called()
    def test_saved_ids_verified(self):
        s=app.parse_workbook(self.workbook())
        with patch.object(app,'latest',return_value=None),patch.object(app,'request',side_effect=[[{'id':123}],[{'du_lieu':s}]]):
            self.assertTrue(app.store_snapshot(s))
        with patch.object(app,'latest',return_value=None),patch.object(app,'request',side_effect=[[{'id':123}],[{'du_lieu':{**s,'records':[]}}]]):
            self.assertRaises(ValueError,app.store_snapshot,s)

if __name__=='__main__':unittest.main()
