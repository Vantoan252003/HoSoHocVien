# -*- coding: utf-8 -*-
# Soát kho câu thật (data-private/ref-sua-bai/so-thuoc/cau-that.txt): câu nào không có trong đúng phiên gốc thì báo; ô nào chưa đủ 3 câu thì liệt kê.
# Chạy từ thư mục copilot:  python3 -I scripts/so-thuoc/cau-that/soat.py
import io, json, os, re, sys, collections
C = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
sys.path.insert(0, C + "/scripts/so-thuoc/loi-thay")
from kho import Kho, chuan
K = Kho(C); D = C + "/data-private/ref-sua-bai/so-thuoc/"
lt = collections.defaultdict(str)  # câu đã trích và kiểm từ trước (DL-040, DL-044)
for ds in json.load(io.open(D + "loi-thay.json", encoding="utf8"))["dong"].values():
    for x in ds: lt[x["n"]] += " | " + x["q"]
ten_gv = {"TV": ("Tuấn Vinh", "Tuấn Vinh"), "THV": ("Thành Vinh", "Nguyễn Thành Vinh")}
phien = {}
def cua(ma):
    """Toàn bộ lời thầy của một mã nguồn. TV-mm-dd-nn và THV-mm-dd-hhmm đọc từ kho audit; D…, M… là phiếu ca REF."""
    if ma in phien: return phien[ma]
    bb = []
    m = re.match(r"(TV|THV)-(\d\d)-(\d\d)-(\d+)$", ma)
    if m:
        f = K.W + "2026-%s-%s/" % (m.group(2), m.group(3)); gv, w = ten_gv[m.group(1)]
        if os.path.exists(f + "10_phien.json"):
            p = json.load(io.open(f + "10_phien.json", encoding="utf8")); kl = json.load(io.open(f + "30_ket_luan.json", encoding="utf8"))
            ds = [x for x in p if x["gv"] == gv and any(k.get("tac_vu") == "Sửa bài" for k in kl.get(x["id"], []))]
            if m.group(1) == "TV": ds = ds[int(m.group(4)) - 1:int(m.group(4))]
            else: ds = [x for x in ds if x["t0"].replace(":", "") == m.group(4)]
            bb = [b.get("x") or "" for x in ds for b in x["body"] if b["w"] == w]
    else: bb = K.ref(ma) or []
    moi = C + "/data-private/ref-sua-bai/ref-moi/" + ma + ".txt"  # ref mới anh Dũng đưa thêm
    if os.path.exists(moi): bb = [io.open(moi, encoding="utf8").read()]
    phien[ma] = " " + chuan(" ".join(bb) + " " + lt[ma]) + " "
    return phien[ma]
HV = r"(?:em|e|chi|anh|co|con|ban|minh|c|a)"
def mau(q):
    out = []
    for p in re.split(r"(\{\w+\})", q):
        out.append(HV if p == "{hv}" else r".{1,90}?" if re.match(r"\{(phan|ngay)\}$", p) else r"" if p == "{vt}" else re.escape(chuan(p)).replace(r"\ ", r"\s+"))
    return re.compile(r"\s*".join(x for x in out if x))
o = None; dem = collections.OrderedDict(); sai = []; tong = 0; trung = set()
for i, l in enumerate(io.open(D + "cau-that.txt", encoding="utf8"), 1):
    l = l.strip()
    if not l or l.startswith("#"): continue
    if l.startswith("["): o = l[1:-1]; dem.setdefault(o, []); continue
    p = [x.strip() for x in l.split(" | ")]; tong += 1
    if len(p) < 2: sai.append((i, "thiếu mã", l)); continue
    if (o, p[1]) in trung: sai.append((i, "trùng", l))
    trung.add((o, p[1])); dem[o].append((p[1], p[2] if len(p) > 2 else ""))
    if not mau(p[1]).search(cua(p[0])): sai.append((i, "không khớp phiên gốc", l))
for x in sai: print("✗ dòng %d · %s · %s" % x)
print("%d câu, %d ô, %d lỗi" % (tong, len(dem), len(sai)))
thieu = [(k, len(v)) for k, v in dem.items() if len(v) < 3 and not k.startswith("bai.")]
print("Ô chưa đủ 3 câu:", ", ".join("%s (%d)" % x for x in thieu) or "không có")
sys.exit(1 if sai else 0)
