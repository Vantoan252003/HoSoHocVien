#!/usr/bin/env python3
# Đọc sheet SO_CAI_CHI_TIET của một file sổ cái audit (.xlsx) → JSON (lưu trong data-private, có dữ liệu cá nhân).
# Dùng: python3 scripts/doc-so-cai.py "<file.xlsx>" "<đầu ra.json>"
import json, re, sys, zipfile

src, dst = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(src)
wb = z.read("xl/workbook.xml").decode()
# Tên sheet theo thứ tự trong workbook ↔ file sheetN.xml (file sổ cái xuất theo đúng thứ tự này)
names = re.findall(r'<(?:x:)?sheet [^>]*?name="([^"]+)"', wb)
path = f"xl/worksheets/sheet{names.index('SO_CAI_CHI_TIET') + 1}.xml"

strs = []
if "xl/sharedStrings.xml" in z.namelist():
    ss = z.read("xl/sharedStrings.xml").decode()
    for si in re.findall(r"<(?:x:)?si>(.*?)</(?:x:)?si>", ss, re.S):
        strs.append("".join(re.findall(r"<(?:x:)?t[^>]*>(.*?)</(?:x:)?t>", si, re.S)))

def unesc(s):
    return s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"').replace("&apos;", "'").replace("&amp;", "&")

x = z.read(path).decode()
rows = {}
for rn, body in re.findall(r'<(?:x:)?row r="(\d+)"[^>]*>(.*?)</(?:x:)?row>', x, re.S):
    cells = {}
    for c in re.findall(r"<(?:x:)?c [^>]*?(?:/>|>.*?</(?:x:)?c>)", body, re.S):
        ref = re.search(r'r="([A-Z]+)\d+"', c).group(1)
        t = re.search(r't="(\w+)"', c)
        v = re.search(r"<(?:x:)?v>(.*?)</(?:x:)?v>", c, re.S)
        it = re.findall(r"<(?:x:)?t[^>]*>(.*?)</(?:x:)?t>", c, re.S)
        if t and t.group(1) == "s" and v: val = strs[int(v.group(1))]
        elif t and t.group(1) == "inlineStr": val = "".join(it)
        elif v: val = v.group(1)
        else: val = ""
        cells[ref] = unesc(val)
    rows[int(rn)] = cells

hdr_rn = next(r for r in sorted(rows) if rows[r].get("A") == "STT")
cols = {k: v for k, v in rows[hdr_rn].items()}
out = []
for r in sorted(rows):
    if r <= hdr_rn or not rows[r].get("A", "").strip().isdigit(): continue
    out.append({cols[k]: rows[r].get(k, "") for k in cols})
json.dump({"cot": list(cols.values()), "dong": out}, open(dst, "w"), ensure_ascii=False, indent=0)
print(f"{len(out)} dòng · cột: {list(cols.values())}")
