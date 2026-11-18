#!/usr/bin/env python3
# Đọc lịch đăng ký ca của MỘT ngày vận hành từ file "Đăng ký ca … .xlsx" (sheet "Tháng MMYYYY") → JSON cho script đối chiếu.
# Bố cục theo đặc tả sheet đăng ký ca: khối tuần cao 38 hàng; hàng ngày 4+38w; tên GV 5+38w; ô giờ 6+38w … 25+38w
# (0–3 Sáng 08–12, 4 nghỉ trưa, 5–8 Trưa, 9–12 Chiều, 13–16 Tối, 17–19 Khuya 00–03); mỗi ngày 16 cột: 12 cột GV + cột "GV phụ trách check".
# Giờ ra: 8…23 trong ngày; 24, 25, 26 = 00, 01, 02 giờ đêm sau (ca Khuya của ngày vận hành này).
# Dùng: python3 scripts/doc-lich-ca.py "<Đăng ký ca.xlsx>" <dd/mm/yyyy> <ten-lich-ca.json: tên viết tắt → tên sổ cái> <đầu ra.json>
import json, re, sys, zipfile, datetime

src, ngay, f_ten, dst = sys.argv[1:5]
d, m, y = map(int, ngay.split("/"))
serial = (datetime.date(y, m, d) - datetime.date(1899, 12, 30)).days
TEN = json.load(open(f_ten))["ten"]

z = zipfile.ZipFile(src)
wb = z.read("xl/workbook.xml").decode()
rid = dict(re.findall(r'<(?:x:)?sheet [^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"', wb))
rels = z.read("xl/_rels/workbook.xml.rels").decode()
tgt = {}
for rel in re.findall(r"<Relationship [^>]*?/>", rels):
    tgt[re.search(r'Id="([^"]+)"', rel).group(1)] = re.search(r'Target="([^"]+)"', rel).group(1)
sheet = f"Tháng {m}{y}"
path = "xl/" + re.sub(r"^/?(xl/)?", "", tgt[rid[sheet]])
ss = ["".join(re.findall(r"<(?:x:)?t[^>]*>(.*?)</(?:x:)?t>", si, re.S)) for si in re.findall(r"<(?:x:)?si>(.*?)</(?:x:)?si>", z.read("xl/sharedStrings.xml").decode(), re.S)]

def col_num(c):
    n = 0
    for ch in c: n = n * 26 + ord(ch) - 64
    return n
cells = {}
for rn, body in re.findall(r'<(?:x:)?row r="(\d+)"[^>]*>(.*?)</(?:x:)?row>', z.read(path).decode(), re.S):
    for c in re.findall(r"<(?:x:)?c [^>]*?(?:/>|>.*?</(?:x:)?c>)", body, re.S):
        ref = re.search(r'r="([A-Z]+)\d+"', c).group(1)
        t = re.search(r't="(\w+)"', c); v = re.search(r"<(?:x:)?v>(.*?)</(?:x:)?v>", c, re.S); it = re.findall(r"<(?:x:)?t[^>]*>(.*?)</(?:x:)?t>", c, re.S)
        val = ss[int(v.group(1))] if t and t.group(1) == "s" and v else "".join(it) if it else (v.group(1) if v else "")
        cells[(int(rn), col_num(ref))] = val.strip()

# tìm khối tuần + cột đầu của ngày: hàng 4+38w, cột đầu ngày = 3 + 16k (C, S, AI, …)
goc = next(((r, c) for (r, c), v in cells.items() if (r - 4) % 38 == 0 and (c - 3) % 16 == 0 and v.replace(".0", "") == str(serial)), None)
if not goc: sys.exit(f"Không thấy ngày {ngay} trong sheet {sheet}")
r0, c0 = goc
GIO = [8, 9, 10, 11, None, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]
gio, check, khongRo, heSo = {}, {}, set(), {}
for k in range(12):
    viet_tat = cells.get((r0 + 1, c0 + k), "")
    if not viet_tat: continue
    for i, h in enumerate(GIO):
        v = cells.get((r0 + 2 + i, c0 + k), "")
        if h is None or not v: continue
        ten = TEN.get(viet_tat)
        if not ten: khongRo.add(viet_tat); ten = f"(lịch) {viet_tat}"
        gio.setdefault(ten, []).append(h); heSo.setdefault(ten, {})[str(h)] = v
for i, h in enumerate(GIO):
    v = cells.get((r0 + 2 + i, c0 + 12), "")
    if h is not None and v: check[str(h)] = TEN.get(v, f"(lịch) {v}")
json.dump({"ngay": ngay, "nguon": f"{src.split('/')[-1]} · sheet {sheet} · ô gốc hàng {r0} cột {c0}", "gio": gio, "heSo": heSo, "check": check,
           "tenLichChuaGhep": sorted(khongRo)}, open(dst, "w"), ensure_ascii=False, indent=1)
print(f"{ngay}: {sum(map(len, gio.values()))} giờ đăng ký của {len(gio)} người; {len(check)} giờ có GV phụ trách check; tên chưa ghép: {sorted(khongRo) or 'không'}")
