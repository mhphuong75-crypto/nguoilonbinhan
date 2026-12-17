import os,sys,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from tomia_case_completion import batch,failure
class Reconciliation(unittest.TestCase):
 def test_off_has_no_writes(self):
  calls=[]
  with patch.dict(os.environ,{'NLBA_TOMIA_AUTO_COMPLETE':'0'}):
   self.assertIsNone(batch(lambda *x:calls.append(x),'https://example.test',None,[],True))
   self.assertIsNone(failure(lambda *x:calls.append(x),'https://example.test'))
  self.assertEqual(calls,[])
 def test_exact_capture_and_failure(self):
  calls=[]
  def api(*args):calls.append(args);return '{}'
  latest={'path':'tomia/source.xlsx','captured_at':'2026-12-17T02:00:00Z'}
  with patch.dict(os.environ,{'NLBA_TOMIA_AUTO_COMPLETE':'1'}):
   batch(api,'https://example.test',latest,[{'ma_ticket':'TEST_1'}],False)
   self.assertEqual(calls[-1][2]['p_tickets'],[])
   self.assertFalse(calls[-1][2]['p_complete'])
   batch(api,'https://example.test',latest,[{'ma_ticket':'TEST_1'}],True)
   self.assertEqual(calls[-1][2]['p_captured_at'],latest['captured_at'])
   self.assertEqual(calls[-1][2]['p_file'],latest['path'])
   failure(api,'https://example.test')
   self.assertIsNone(calls[-1][2]['p_captured_at'])
   self.assertFalse(calls[-1][2]['p_complete'])
   with self.assertRaises(ValueError):batch(api,'https://example.test',None,[],True)
if __name__=='__main__':unittest.main()
