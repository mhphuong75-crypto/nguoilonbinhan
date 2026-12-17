"""Guarded Tomia action reconciliation. Off until its schema and tests are approved."""
import os,json,uuid

def enabled():
    return os.environ.get('NLBA_TOMIA_AUTO_COMPLETE','0') == '1'

def batch(goi,url,latest,tickets,complete):
    if not enabled():
        return None
    if not latest or not latest.get('captured_at') or not latest.get('path'):
        raise ValueError('Missing exact Tomia source capture')
    return goi(url+'/rest/v1/rpc/nlba_sync_tomia_case_actions','POST',{
        'p_id':str(uuid.uuid4()),'p_captured_at':latest['captured_at'],
        'p_file':latest['path'],'p_complete':bool(complete),'p_tickets':tickets if complete else []})

def failure(goi,url):
    if not enabled():
        return None
    return goi(url+'/rest/v1/rpc/nlba_sync_tomia_case_actions','POST',{
        'p_id':str(uuid.uuid4()),'p_captured_at':None,
        'p_file':'unconfirmed-import','p_complete':False,'p_tickets':[]})
