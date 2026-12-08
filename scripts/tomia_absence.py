#!/usr/bin/env python3
"""Read all 15 school sheets of monthly Tomia absence exports, retaining old snapshots on error."""
import datetime as dt
import hashlib
import io
import json
import re
from urllib.parse import urlencode
import openpyxl
import tomia

SOURCE = 'tomia_bao_vang_v1'
SCHOOLS = {'MEBITIS':'Bitis','MECC':'Củ Chi','MEHT':'Hồ Tây','MeHVT':'Hoàng Văn Thụ','MeKM':'Kim Mã','MELD':'Linh Đàm','MENTT':'Nguyễn Trọng Tuyển','MEPCT':'Phan Chu Trinh','meqa':'Quảng An','MEQTG':'Quốc Tử Giám','METD':'Tân Định','memon':'Tân Thuận','methaodien':'Thảo Điền','MEVSIP':'VSIP','MEVD':'Vườn Đào'}

def day(value):
    value=str(value or '')
    try:
        parsed=dt.date.fromisoformat(value)
        return value if parsed.isoformat()==value else None
    except ValueError:
        return None

def parse_workbook(wb):
    if any(s not in wb.sheetnames for s in [*SCHOOLS,'Tổng hợp']):
        raise ValueError('Bao vang thieu sheet Tong hop hoac mot trong 15 co so')
    summary=list(wb['Tổng hợp'].values)
    caption=str(summary[1][0] if len(summary)>1 else '')
    match=re.search(r'giao với (\d{2})/(\d{2})/(\d{4}) - (\d{2})/(\d{2})/(\d{4})',caption)
    exported=re.search(r'Xuất lúc (\d{2}:\d{2}) (\d{2})/(\d{2})/(\d{4})',caption)
    if not match or not exported or 'Trạng thái đơn: Tất cả' not in caption:
        raise ValueError('Bao vang thieu khoang ngay, moc xuat hoac chua doc moi trang thai')
    a,b,c,d,e,f=match.groups();start=f'{c}-{b}-{a}';through=f'{f}-{e}-{d}'
    if not day(start) or not day(through) or start[8:]!='01' or start[:7]!=through[:7] or start>through:
        raise ValueError('Can xuat tung thang, tu ngay 01 den cuoi thang hoac hom nay')
    hm,d,m,y=exported.groups();exported_ui=f'{y}-{m}-{d} {hm}'
    records=[];seen=set();counts={}
    for school in SCHOOLS:
        rows=list(wb[school].values)
        headers=list(rows[2]) if len(rows)>2 else []
        required=['ID đơn','Mã trẻ','Họ tên trẻ','Lớp','Nghỉ từ ngày','Nghỉ đến ngày','Số ngày','Thời gian gửi','Trạng thái']
        if any(h not in headers for h in required):
            raise ValueError(f'Sheet {school} thieu cot bat buoc')
        def get(row,key):
            return row[headers.index(key)] if key in headers and headers.index(key)<len(row) else None
        count=0
        for row in rows[3:]:
            if not any(v is not None and v!='' for v in row):
                continue
            request=str(get(row,'ID đơn') or '')
            key=(school,request)
            begin=day(get(row,'Nghỉ từ ngày'));end=day(get(row,'Nghỉ đến ngày'))
            student=str(get(row,'Mã trẻ') or '');name=str(get(row,'Họ tên trẻ') or '')
            days=get(row,'Số ngày')
            if not request.isdigit() or key in seen or not student or not name or not begin or not end or begin>end or end<start or begin>through or isinstance(days,bool) or not isinstance(days,(int,float)) or days<0:
                raise ValueError(f'Sheet {school}: ma/dong/ngay khong hop le hoac trung ID')
            refund=get(row,'Số ngày hoàn phí')
            if refund is None: refund=get(row,'Số ngày được hoàn phí')
            if refund is not None and (isinstance(refund,bool) or not isinstance(refund,(int,float)) or refund<0 or int(refund)!=refund):
                raise ValueError(f'Sheet {school}: so ngay hoan phi nguon khong hop le')
            seen.add(key);count+=1
            records.append({'request_id':request,'school':school,'student_id':student,'name':name,'class_name':get(row,'Lớp'),'submitted_ui':get(row,'Thời gian gửi'),'created_ui':get(row,'Thời gian tạo đơn'),'start':begin,'end':end,'days':days,'status':get(row,'Trạng thái'),'confirmed_ui':get(row,'Thời gian xác nhận'),'cancelled_ui':get(row,'Thời gian hủy'),'source_refund_days':refund,'refund_days_month':None})
        counts[school]=count
    whole=[r for r in summary[3:] if len(r)>2 and r[1]=='Cả trường']
    if len(whole)!=15 or len({r[0] for r in whole})!=15 or any(r[0] not in counts or r[2]!=counts[r[0]] for r in whole):
        raise ValueError('Tong don 15 co so khong khop cac sheet chi tiet')
    return {'schema':SOURCE,'month':start[:7],'from':start,'through':through,'exported_ui':exported_ui,'all_statuses':True,'schools':list(SCHOOLS),'counts':counts,'total_records':len(records),'records':records,'import_method':'tomia_bookmark_v5','limitation':'Đơn hiện tại; không gồm trẻ đã lưu trữ hoặc không thuộc năm học hiện tại. Giờ giữ theo file Tomia. Ngày hoàn phí do NLBA tính theo lịch và điều kiện chính sách; trường hợp chưa rõ được đánh dấu kiểm tra.'}

def request(path,**kwargs):
    return json.loads(tomia.goi(tomia.SB_URL+path,**kwargs) or 'null')

def files():
    result=[];offset=0;seen=set()
    while True:
        page=request('/storage/v1/object/list/kho-tho',method='POST',body={'prefix':'tomia-absence/','limit':200,'offset':offset,'sortBy':{'column':'name','order':'asc'}})
        if not isinstance(page,list):raise ValueError('Khong doc duoc danh sach file bao vang')
        for item in page:
            if item['name'] in seen:raise ValueError('Danh sach file lap trang')
            seen.add(item['name'])
            if item['name'].endswith('.xlsx'):result.append(item)
        if len(page)<200:break
        offset+=len(page)
    return sorted(result,key=lambda r:(r.get('updated_at') or r.get('created_at') or '',r['name']))

def latest(month):
    rows=request('/rest/v1/stg_raw?'+urlencode({'select':'du_lieu','nguon':'eq.'+SOURCE,'du_lieu->>month':'eq.'+month,'order':'ts.desc','limit':1}))
    return rows[0]['du_lieu'] if rows else None

def store_snapshot(snapshot):
    old=latest(snapshot['month'])
    if old and (old['through']>snapshot['through'] or old['exported_ui']>snapshot['exported_ui']):
        return False
    saved=request('/rest/v1/stg_raw',method='POST',body={'nguon':SOURCE,'du_lieu':snapshot},headers={'Prefer':'return=representation'})
    if not isinstance(saved,list) or len(saved)!=1:raise ValueError('Chua nhan duoc ID ban luu bao vang')
    check=request('/rest/v1/stg_raw?'+urlencode({'select':'du_lieu','id':'eq.'+str(saved[0]['id'])}))
    got=check[0]['du_lieu'] if check else {}
    keys=lambda p:sorted((r['school'],r['request_id']) for r in p.get('records',[]))
    if keys(got)!=keys(snapshot) or got.get('total_records')!=snapshot['total_records']:
        raise ValueError('Ban luu bao vang chua doi soat du ma don')
    return True

def main():
    complete=set();offset=0
    while True:
        page=request('/rest/v1/ingest_run?'+urlencode({'select':'message','source':'eq.tomia_absence_file_v1','status':'eq.ok','order':'run_id','limit':1000,'offset':offset}))
        complete.update(r['message'] for r in page)
        if len(page)<1000:break
        offset+=len(page)
    errors=[];imported=0
    for item in files():
        path='tomia-absence/'+item['name'];identity=json.dumps({'file':path,'captured_at':item.get('updated_at') or item.get('created_at')},sort_keys=True)
        if identity in complete:continue
        try:
            data=tomia.goi(tomia.SB_URL+'/storage/v1/object/kho-tho/'+path,raw=True)
            if len(data)>30*1024*1024 or not data.startswith(b'PK\x03\x04'):raise ValueError('File bao vang khong phai Excel hop le')
            wb=openpyxl.load_workbook(io.BytesIO(data),read_only=True,data_only=True)
            try:snapshot=parse_workbook(wb)
            finally:wb.close()
            snapshot['source_file']=path;snapshot['source_sha256']=hashlib.sha256(data).hexdigest()
            inserted=store_snapshot(snapshot)
            request('/rest/v1/ingest_run',method='POST',body={'source':'tomia_absence_file_v1','window_start':snapshot['from'],'window_end':snapshot['through'],'rows_written':snapshot['total_records'] if inserted else 0,'status':'ok','message':identity},headers={'Prefer':'return=minimal'})
            imported+=int(inserted)
            print(f"Bao vang {snapshot['month']}: {snapshot['total_records']} don, 15 co so; {'da luu va doi soat' if inserted else 'giu ban moi hon'}")
        except Exception as exc:
            errors.append(path)
            request('/rest/v1/ingest_run',method='POST',body={'source':'tomia_absence_file_v1','status':'error','message':json.dumps({'file':path,'error':type(exc).__name__+': '+str(exc)},ensure_ascii=False)},headers={'Prefer':'return=minimal'})
            print(f'Bao vang: LOI {path}: {exc}')
    print(f'Da nhap {imported} ban bao vang moi; {len(errors)} file chua hoan tat')
    if errors:raise RuntimeError('Bao vang chua nhap du; giu ban cu va xem ingest_run')

if __name__=='__main__':main()
