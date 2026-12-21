"""Nạp số của sheet Đăng ký ca (file .xlsx tải về) và sổ cái WU vào máy chủ, cho tab Kết quả / Lịch làm.

Chép cách đọc của demo/nap-ca-that.py và demo/nap-so-cai.py (bản gốc). Chỉ đọc file trên máy này, không gọi mạng.
Không in số liệu ra màn hình, chỉ in số dòng.

Cách chạy (trong thư mục backend):
    .venv/bin/python -m scripts.nap_ca                       # tự tìm file "Đăng ký ca - Team GV*.xlsx" mới nhất
    .venv/bin/python -m scripts.nap_ca --ca "/đường/dẫn/file.xlsx" --so-cai "/thư/mục/có/SO_CAI_FINAL_WU_*.xlsx"
    thêm --lich để điền sẵn lịch đăng ký của sheet cho những tuần chưa ai đăng ký trên web (như bản gốc)

Nguồn lưu ở bảng ca_nguon (ca-that, so-cai). Nạp lại thì thay bản cũ.
"""
from __future__ import annotations

import argparse
import datetime as dt
import glob
import html
import os
import re
import sys
import zipfile
from pathlib import Path

from sqlalchemy import select

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import app.models_all  # noqa: E402,F401
from app.core import models as CM  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.db import Base, SessionLocal, engine  # noqa: E402
from app.dang_ky_ca import models as M  # noqa: E402
from app.dang_ky_ca.luat import SLOTS, key  # noqa: E402

NGAY_DAU = 46328  # 02/11/2026 theo số ngày của sheet
NGAY_DAU_D = dt.date(2026, 11, 2)
DA_NGHI = {"Phương", "Hằng"}  # đã nghỉ: sheet còn tên thì bỏ qua lặng lẽ
TIM = ("~/Documents/VIBECODE TEAM SB", "~/Desktop", "~/Downloads")


# ---------------------------------------------------------------- đọc xlsx (thẳng XML, giá trị đã tính sẵn)
def col(c: str) -> int:
    n = 0
    for ch in c:
        n = n * 26 + ord(ch) - 64
    return n


def ten_cot(n: int) -> str:
    s = ""
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def ds_tab(path: str) -> list[str]:
    wb = zipfile.ZipFile(path).read("xl/workbook.xml").decode()
    return re.findall(r'<(?:\w+:)?sheet [^>]*name="([^"]+)"', wb)


def doc_o(path: str, tab: str) -> dict:
    z = zipfile.ZipFile(path)
    try:
        ss = re.findall(r"<si>(.*?)</si>", z.read("xl/sharedStrings.xml").decode(), re.S)
    except KeyError:
        ss = []
    ss = [html.unescape("".join(re.findall(r"<t[^>]*>(.*?)</t>", x, re.S))) for x in ss]
    wb = z.read("xl/workbook.xml").decode()
    rid = {html.unescape(k): v for k, v in re.findall(r'<(?:\w+:)?sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"', wb)}[tab]
    rels = {}
    for m in re.finditer(r"<Relationship [^>]*>", z.read("xl/_rels/workbook.xml.rels").decode()):
        rels[re.search(r'Id="([^"]+)"', m.group(0)).group(1)] = re.search(r'Target="([^"]+)"', m.group(0)).group(1)
    t = rels[rid].lstrip("/")
    t = t if t.startswith("xl/") else "xl/" + t
    C = {}
    for c in re.finditer(r'<c r="([A-Z]+\d+)"([^>]*?)(?:/>|>(.*?)</c>)', z.read(t).decode(), re.S):
        r, attr, body = c.groups()
        v = re.search(r"<v>(.*?)</v>", body or "", re.S)
        if not v:
            ist = re.search(r"<is>(.*?)</is>", body or "", re.S)
            if ist:
                C[r] = html.unescape("".join(re.findall(r"<t[^>]*>(.*?)</t>", ist.group(1), re.S)))
            continue
        val = v.group(1)
        if 't="s"' in attr:
            val = ss[int(val)]
        elif 't="str"' in attr or 't="e"' in attr:
            val = html.unescape(val)
        else:
            try:
                val = float(val)
            except ValueError:
                pass
        C[r] = val
    return C


def so(v) -> float:
    return v if isinstance(v, float) else 0.0


# ---------------------------------------------------------------- sheet Đăng ký ca (doc_ca của bản gốc)
def file_moi_nhat() -> str | None:
    """File sheet mới nhất: bản tiện ích tải mỗi sáng (TRO_LY_DIR/sheet-tai-ve/DANG-KY-CA_*.xlsx) hoặc file để tay ở TIM."""
    ds = [f for d in TIM for f in glob.glob(os.path.join(os.path.expanduser(d), "Đăng ký ca - Team GV*.xlsx"))]
    if d := get_settings().tro_ly_dir.strip():
        ds += glob.glob(os.path.join(d, "sheet-tai-ve", "DANG-KY-CA_*.xlsx"))
    return max(ds, key=os.path.getmtime) if ds else None


def nap_ca_that(db, path: str) -> str:
    """Đọc file sheet Đăng ký ca, thay bản ca-that (tab Kết quả, Kết quả đội, Chi phí, Phiếu lương). Chưa commit."""
    gvs = list(db.scalars(select(CM.Staff).where(CM.Staff.shift_role == "gv")))
    ca = doc_ca(path, {p.name: p.short_name for p in gvs if p.short_name})
    db.merge(M.CaNguon(ten="ca-that", data=ca, nap_luc=dt.datetime.now()))
    return (f"Sheet Đăng ký ca: {len(ca['gv'])} GV · {ca['soTuan']} tuần · {len(ca['thang'])} tab tháng · số tới "
            f"{(NGAY_DAU_D + dt.timedelta(days=ca['homNay'])):%d/%m}"
            + (f" · {ca['boQua']} tên trên sheet chưa có trong danh sách nhân sự (bỏ qua)" if ca["boQua"] else ""))


def doc_ca(path: str, ten_ngan: dict[str, str]) -> dict:
    """Đọc mọi tab tháng từ tháng 11/2026 (Tháng 112026, Tháng 122026, ...), nối thành một dãy ngày kể từ 02/11/2026.
    ten_ngan: họ tên đầy đủ → tên gọi ngắn ghi ở lưới giờ của sheet."""
    tabs = []
    for t in ds_tab(path):
        t = html.unescape(t)
        m = re.fullmatch(r"Tháng (\d{1,2})(20\d\d)", t)
        if not m:
            continue
        C = doc_o(path, t)
        a4 = C.get("A4")
        if not isinstance(a4, float) or a4 < NGAY_DAU:
            continue
        so_tuan = 0
        while isinstance(C.get("A" + str(4 + 38 * so_tuan)), float):
            so_tuan += 1
        tabs.append((int(a4), t, int(m.group(1)), C, so_tuan))
    tabs.sort()
    if not tabs or tabs[0][0] != NGAY_DAU:
        raise SystemExit("Không thấy tab Tháng 112026 trong file sheet")
    hom_nay = int(so(tabs[0][3].get("FG1"))) - NGAY_DAU  # ô TODAY của sheet lúc tải file
    W = (tabs[-1][0] - NGAY_DAU) // 7 + tabs[-1][4]
    N = W * 7
    gv, dy, du, lich, thang, bo_qua = {}, {}, {}, {}, [], set()
    ngan = {v: k for k, v in ten_ngan.items()}
    GIO = [8, 9, 10, 11, None, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 2]
    for a4, _tab, so_thang, C, so_tuan in tabs:
        w0 = (a4 - NGAY_DAU) // 7
        thang.append({"ten": "Tháng %d" % so_thang, "tu": w0 * 7, "den": (w0 + so_tuan) * 7 - 1, "tuan": [w0, w0 + so_tuan - 1]})
        for wl in range(so_tuan):
            w = w0 + wl
            for i in range(12):
                r = 6 + 38 * wl + i
                ten = C.get("DV" + str(r))
                if not isinstance(ten, str) or not ten.strip():
                    continue
                n = ten.strip()
                if n not in ten_ngan:
                    if n not in DA_NGHI:
                        bo_qua.add(n)
                    continue
                ds = gv.setdefault(n, [[[0, 0] for _ in range(5)] for _ in range(N)])
                dd = du.setdefault(n, ["0"] * N)
                for d in range(7):
                    for ci in range(5):
                        g = so(C.get(ten_cot(col("FL") + 6 * d + ci) + str(r)))
                        u = so(C.get(ten_cot(col("HD") + 6 * d + ci) + str(r)))
                        ds[w * 7 + d][ci] = [g, round(u, 2)]
                    dd[w * 7 + d] = "1" if all(isinstance(C.get(ten_cot(col("HD") + 6 * d + ci) + str(r)), float) for ci in range(5)) else "0"
                dy.setdefault(n, [None] * W)[w] = so(C.get("DY" + str(r))) if so_thang == 11 else None
            for d in range(7):
                c0 = col("C") + 16 * d
                cot_gv = {}
                for j in range(12):
                    t = str(C.get(ten_cot(c0 + j) + str(5 + 38 * wl)) or "").strip()
                    if t and t not in ngan and t not in DA_NGHI:
                        bo_qua.add(t)
                    cot_gv[c0 + j] = ngan.get(t)
                ngay = {"gv": {}, "ck": {}}
                for k, h in enumerate(GIO):
                    if h is None:
                        continue
                    r = 6 + 38 * wl + k
                    for cc, n in cot_gv.items():
                        v = C.get(ten_cot(cc) + str(r))
                        if n and isinstance(v, str) and v.strip().lower().startswith("x"):
                            ngay["gv"].setdefault(n, []).append(h)
                    ck = ngan.get(str(C.get(ten_cot(c0 + 12) + str(r)) or "").strip())
                    if ck:
                        ngay["ck"][h] = ck
                lich[w * 7 + d] = ngay
    return {"nguon": os.path.basename(path), "homNay": hom_nay, "soTuan": W, "thang": thang, "gv": gv, "dy": dy,
            "du": {k: "".join(v) for k, v in du.items()}, "lich": lich, "boQua": len(bo_qua)}


# ---------------------------------------------------------------- sổ cái WU (nap-so-cai.py của bản gốc)
CA = ["Sáng", "Trưa", "Chiều", "Tối", "Khuya"]
LOAI = ["Sửa bài", "Check trình độ", "Tâm sự", "Giải đáp/Xử lý vấn đề", "Bảo lưu", "Gửi tài liệu", "Râu ria"]
TEN_SC = {"Thư Nguyễn": "Minh Thư", "Huy Trần": "Trần Huy"}  # sổ cái ghi khác tên ở web
BO = ("NGUỒN=", "Page ", "CID=", "GIỜ_GV=", "MÃ=", "LUẬT=", "LÀM THÊM SAU 0H")


def gon(g: str):
    gio = (re.search(r"GIỜ_GV=([0-9:–-]+)", g) or [None, ""])[1]
    the = re.findall(r"\[([A-Z0-9_, ]+)\]", g)
    ma = sorted({x.strip() for t in the for x in t.split(",") if x.strip()})
    g = re.sub(r"\[[A-Z0-9_, ]+\]", "", g)
    phan = [p.strip() for p in g.split(";")]
    phan = [p for p in phan if p and not p.startswith(BO)]
    t = "; ".join(phan)
    t = re.sub(r"\s*Flow [ABC]\.?\s*$", "", t).strip()
    t = re.sub(r"^Đạt kèm nhắc:\s*", "", t)
    t = re.sub(r"\s*→\s*Đạt kèm nhắc\.?$", ".", t)
    t = re.sub(r"\s+", " ", t).strip(" ;")
    return gio, t, ma


def hang(C: dict) -> list[list]:
    """Ô → các hàng (A..J), theo số hàng tăng dần."""
    rows: dict[int, dict[int, object]] = {}
    for ref, v in C.items():
        m = re.fullmatch(r"([A-Z]+)(\d+)", ref)
        rows.setdefault(int(m.group(2)), {})[col(m.group(1)) - 1] = v
    out = []
    for r in sorted(rows):
        out.append([rows[r].get(i) for i in range(10)])
    return out


def doc_so_cai(thu_muc: str) -> dict | None:
    fs = sorted(glob.glob(os.path.join(thu_muc, "SO_CAI_FINAL_WU_*.xlsx")))
    if not fs:
        return None
    gv, ngay = {}, set()
    for f in fs:
        rows = hang(doc_o(f, "SO_CAI_CHI_TIET"))
        h = [i for i, r in enumerate(rows) if r[0] == "STT"][0]
        for r in rows[h + 1:]:
            if r[0] is None:
                continue
            d = (dt.datetime.strptime(str(r[1]), "%d/%m/%Y").date() - NGAY_DAU_D).days
            ngay.add(d)
            ten = TEN_SC.get(r[2], r[2])
            gio, ghi, ma = gon(str(r[9] or ""))
            st = 0 if r[7] != "Đạt" else (2 if "NHAC" in ma else 1)
            ma = [m for m in ma if m != "NHAC"]
            hv = str(r[4] or "").strip()
            dong = [d, CA.index(r[3]), LOAI.index(r[5]), round(float(r[6] or 0), 2), st, hv, gio, ghi if st != 1 else ghi[:110], ma]
            if st != 1:
                dong.append(str(r[8] or "").strip()[:600])
            gv.setdefault(ten, []).append(dong)
    return {"tu": min(ngay), "den": max(ngay), "nguon": "Sổ cái Dũng chốt · luật V1.6", "ca": CA, "loai": LOAI, "gv": gv}


# ---------------------------------------------------------------- ghi vào máy chủ
def dien_lich(db, ca: dict, gvs: list[CM.Staff]) -> int:
    """Tuần chưa ai đăng ký trên web: lấy lịch của sheet làm lịch đã gửi (bản gốc làm vậy với tuần đang đăng ký)."""
    id_of = {p.name: p.id for p in gvs}
    si_gio = {s["h"]: si for si, s in enumerate(SLOTS)}
    so_tuan = 0
    for w in range(ca["soTuan"]):
        tuan = NGAY_DAU_D + dt.timedelta(days=7 * w)
        if db.scalar(select(M.CaReg.staff_id).where(M.CaReg.week == tuan).limit(1)):
            continue
        sel: dict[str, set[int]] = {}
        ck: dict[int, tuple[str, bool]] = {}
        for d in range(7):
            L = ca["lich"].get(w * 7 + d) or ca["lich"].get(str(w * 7 + d))
            if not L:
                continue
            for n, hs in L["gv"].items():
                for h in hs:
                    if h in si_gio and n in id_of:
                        sel.setdefault(n, set()).add(key(d, si_gio[h]))
            for h, n in L["ck"].items():
                if int(h) in si_gio and n in id_of:
                    ck[key(d, si_gio[int(h)])] = (n, False)
        if not sel:
            continue
        now = dt.datetime.now()
        for n, s in sel.items():
            ks = sorted(s)
            db.add(M.CaReg(week=tuan, staff_id=id_of[n], sel=ks, status="gui", sel_gui=ks, gui_at=now, rieng={}, tang=[]))
        for k, (n, _) in ck.items():
            db.add(M.CaCheck(week=tuan, k=k, staff_id=id_of[n], muon=k not in sel.get(n, set())))
        so_tuan += 1
    return so_tuan


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ca", help="file xlsx sheet Đăng ký ca (bỏ trống: tự tìm file mới nhất)")
    ap.add_argument("--so-cai", help="thư mục có các file SO_CAI_FINAL_WU_*.xlsx")
    ap.add_argument("--lich", action="store_true", help="điền lịch của sheet cho tuần chưa ai đăng ký trên web")
    a = ap.parse_args()
    Base.metadata.create_all(engine, checkfirst=True)
    db = SessionLocal()
    gvs = list(db.scalars(select(CM.Staff).where(CM.Staff.shift_role == "gv")))
    path = a.ca or file_moi_nhat()
    if path:
        print(nap_ca_that(db, path))
        if a.lich:
            print(f"Điền lịch của sheet cho {dien_lich(db, db.get(M.CaNguon, 'ca-that').data, gvs)} tuần chưa ai đăng ký trên web")
    else:
        print("Không thấy file sheet Đăng ký ca (.xlsx)")
    if a.so_cai:
        sc = doc_so_cai(a.so_cai)
        if sc:
            db.merge(M.CaNguon(ten="so-cai", data=sc, nap_luc=dt.datetime.now()))
            print(f"Sổ cái: {len(sc['gv'])} GV · {sum(map(len, sc['gv'].values()))} việc")
        else:
            print("Thư mục sổ cái không có file SO_CAI_FINAL_WU_*.xlsx")
    db.commit()


if __name__ == "__main__":
    main()
