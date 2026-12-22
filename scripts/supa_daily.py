#!/usr/bin/env python3
"""Process only the newest complete SUPA export pair. No personal data in logs."""
import io
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

import openpyxl
from supa import SB_URL, SB_KEY, BUCKET, goi, boc_bo, chu

EXPECTED = {"an_toan": 16, "abc": 3}


def choose_pair(rows):
    if not rows:
        return None
    newest = rows[0]
    window = (newest["du_lieu"].get("tu"), newest["du_lieu"].get("den"))
    if not all(window):
        raise ValueError("invalid export window")
    found = {}
    for row in rows:
        meta = row["du_lieu"]
        group = meta.get("nhom")
        if (meta.get("tu"), meta.get("den")) != window or group not in EXPECTED:
            continue
        if group not in found:
            found[group] = row
    if set(found) != set(EXPECTED):
        return None
    for group, row in found.items():
        meta = row["du_lieu"]
        if meta.get("so_bieu_mau") != EXPECTED[group]:
            raise ValueError("unexpected form count")
        if not re.fullmatch(r"supa/" + group + r"_\d+\.xlsx", meta.get("tep", "")):
            raise ValueError("invalid storage path")
    return [found[g] for g in EXPECTED]


def parse_file(data, group, path):
    wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    try:
        if "Report" not in wb.sheetnames:
            raise ValueError("missing Report sheet")
        codes = [s for s in wb.sheetnames if s != "Report"]
        if len(codes) != EXPECTED[group]:
            raise ValueError("unexpected workbook sheet count")
        titles = {}
        for row in wb["Report"].iter_rows(values_only=True):
            if len(row) >= 3 and chu(row[1]) in codes:
                titles[chu(row[1])] = chu(row[2], 200)
        if set(titles) != set(codes):
            raise ValueError("missing questionnaire mapping")
        phieu, truot = [], []
        for code in codes:
            ws = wb[code]
            p, t = boc_bo(ws, code, titles[code], path)
            # Check each nonempty response ID was actually parsed; an empty form is allowed,
            # but rows with an ID and no valid date/answers are not silently discarded.
            header = None
            first_answer = None
            question_cols = []
            found_ids = set()
            empty_rows = 0
            for row in ws.iter_rows(values_only=True):
                if header is None:
                    labels = [(chu(v, 60) or "").lower() for v in row]
                    if any("người trả lời" in x for x in labels) and "id" in labels:
                        header = labels.index("id")
                        meta = {"id", "người trả lời", "địa điểm", "ngày thực hiện", "quản lý trực tiếp", "mã địa điểm", "mã nhân viên", "stt"}
                        first_answer = max(j for j, x in enumerate(labels) if x in meta) + 1
                        question_cols = [j for j in range(first_answer, len(labels)) if labels[j]]
                elif header < len(row):
                    pid = chu(row[header], 60)
                    if pid:
                        if any(j < len(row) and chu(row[j], 200) for j in question_cols):
                            found_ids.add(pid)
                        else:
                            empty_rows += 1
            if header is None or found_ids != {r["id"] for r in p}:
                print("SUPA validation: form", codes.index(code)+1, "header found", header is not None,
                      "answered IDs", len(found_ids), "parsed", len(p), "blank-answer rows", empty_rows, flush=True)
                raise ValueError("worksheet responses missing or invalid")
            phieu.extend(p)
            truot.extend(t)
        if not phieu:
            raise ValueError("empty export group")
        return phieu, truot
    finally:
        wb.close()


def request_json(path, payload=None, method="POST", timeout=110, prefer=None):
    encoded = None if payload is None else json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()
    headers = {"apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY, "Content-Type": "application/json"}
    if prefer:
        headers["Prefer"] = prefer
    req = urllib.request.Request(SB_URL+path,data=encoded,method=method,headers=headers)
    with urllib.request.urlopen(req,timeout=timeout) as response:
        data = response.read()
        return json.loads(data) if data else None


def chunks(rows, max_bytes=700000, max_rows=3000):
    result = []
    part, size = [], 0
    for row in rows:
        n=len(json.dumps(row,ensure_ascii=False,separators=(",", ":")).encode())+1
        if part and (size+n>max_bytes or len(part)>=max_rows):
            result.append(part)
            part,size=[],0
        part.append(row)
        size+=n
    if part or not result:
        result.append(part)
    return result


def publish(ids, p, t):
    batch = "-".join(map(str,ids))
    # Clear only the current export's unpublished staging, never the published tables.
    request_json("/rest/v1/nlba_supa_stage_v1?batch=eq."+batch,method="DELETE",prefer="return=minimal")
    pp,tt=chunks(p),chunks(t)
    for kind,parts in (("p",pp),("t",tt)):
        for i,data in enumerate(parts):
            request_json("/rest/v1/nlba_supa_stage_v1?on_conflict=batch,kind,part",
                         {"batch":batch,"kind":kind,"part":i,"data":data},
                         prefer="resolution=merge-duplicates,return=minimal")
        print("SUPA staged",kind,"parts",len(parts),flush=True)
    return request_json("/rest/v1/rpc/nlba_supa_publish_staged_v1",
        {"p_raw_ids":ids,"p_phieu_parts":len(pp),"p_truot_parts":len(tt),"p_phieu_count":len(p),"p_truot_count":len(t)},
        timeout=180)


def main():
    raw = json.loads(goi(SB_URL + "/rest/v1/stg_raw?nguon=eq.supa&select=id,ts,du_lieu&order=ts.desc,id.desc&limit=30"))
    pair = choose_pair(raw)
    if pair is None:
        print("SUPA: waiting for both exports of the same bookmark run.")
        return
    state = json.loads(goi(SB_URL + "/rest/v1/lan_lam_moi?ten=eq.supa_raw&select=luc"))
    if state and state[0]["luc"] >= max(row["ts"] for row in pair):
        print("SUPA: newest complete pair already published.")
        return
    # Fail fast while staged-publish migration is unavailable. Do not send oversized payloads.
    goi(SB_URL + "/rest/v1/nlba_supa_stage_v1?select=batch&limit=1")
    p, t = [], []
    for row in pair:
        meta = row["du_lieu"]
        path = meta["tep"]
        data = goi(SB_URL + "/storage/v1/object/" + BUCKET + "/" + urllib.parse.quote(path, safe="/"), raw=True)
        a, b = parse_file(data, meta["nhom"], path)
        print("SUPA group", meta["nhom"], "forms", EXPECTED[meta["nhom"]], "checks", len(a), "detail rows", len(b), flush=True)
        p.extend(a)
        t.extend(b)
    if len({x["id"] for x in p}) != len(p) or len({x["khoa"] for x in t}) != len(t):
        raise ValueError("duplicate response IDs")
    result = publish([r["id"] for r in pair], p, t)
    if result.get("status") not in ("ok", "already_published"):
        raise ValueError("publish not confirmed")
    print("SUPA publish:", result.get("status"), "checks", len(p), "details", len(t),
          "date", result.get("first_day"), result.get("last_day"), flush=True)


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as exc:
        # Do not print response bodies, which may contain private staff/checklist records.
        print("SUPA processing failed: HTTP", exc.code, file=sys.stderr)
        sys.exit(1)
    except Exception as exc:
        print("SUPA processing failed:", type(exc).__name__,
              str(exc) if isinstance(exc, ValueError) and str(exc) in (
                  "invalid export window", "unexpected form count", "invalid storage path",
                  "missing Report sheet", "unexpected workbook sheet count", "missing questionnaire mapping",
                  "worksheet responses missing or invalid", "empty export group",
                  "duplicate response IDs", "publish not confirmed") else "see private diagnostics",
              file=sys.stderr)
        sys.exit(1)
