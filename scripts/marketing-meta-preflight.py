"""Read-only check of existing Meta connection. Never print credentials or provider response bodies."""
import os,json,urllib.request,urllib.parse,urllib.error,datetime
TOKEN=os.environ.get('META_TOKEN','').strip()
ACCOUNT='2786715471566158'
REFERENCE='120228475375070168'

def get(path,fields=None):
 url='https://graph.facebook.com/v23.0/'+path
 if fields:url+='?'+urllib.parse.urlencode({'fields':fields})
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'Authorization':'Bearer '+TOKEN}),timeout=30) as r:return json.load(r),None
 except urllib.error.HTTPError as e:
  try:code=json.loads(e.read()).get('error',{}).get('code')
  except Exception:code=None
  return None,code
 except Exception:return None,None

result={'ad_account_id':ACCOUNT,'checked_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'connection_present':bool(TOKEN),'account_readable':False,'scopes_readable':False,'ads_management':None,'page_id':None,'provider_error_code':None}
if TOKEN:
 account,code=get('act_'+ACCOUNT,'id')
 result['account_readable']=bool(account and account.get('id')=='act_'+ACCOUNT)
 result['provider_error_code']=code
 scopes,_=get('me/permissions')
 if scopes and isinstance(scopes.get('data'),list):
  result['scopes_readable']=True
  result['ads_management']=any(p.get('permission')=='ads_management' and p.get('status')=='granted' for p in scopes['data'])
 if result['account_readable']:
  ad,_=get(REFERENCE,'creative{object_story_spec,effective_object_story_id}')
  creative=(ad or {}).get('creative',{})
  page=(creative.get('object_story_spec') or {}).get('page_id')
  if not page:page=str(creative.get('effective_object_story_id','')).split('_')[0]
  if page and str(page).isdigit():result['page_id']=str(page)
# Only booleans/error code reach logs; account and Page IDs remain in private database.
print(json.dumps({k:result[k] for k in ['connection_present','account_readable','scopes_readable','ads_management','provider_error_code']}))
sb=os.environ.get('SUPABASE_URL','').rstrip('/')
key=os.environ.get('SUPABASE_KEY','')
if sb and key:
 try:
  req=urllib.request.Request(sb+'/rest/v1/marketing_meta_connection_checks?on_conflict=ad_account_id',data=json.dumps(result).encode(),headers={'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json','Prefer':'resolution=merge-duplicates,return=minimal'},method='POST')
  with urllib.request.urlopen(req,timeout=30):print('Private preflight record saved')
 except Exception:print('Private preflight record could not be saved')
