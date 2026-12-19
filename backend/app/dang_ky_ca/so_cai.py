"""Module quản lý nhập Excel sổ cái audit KQ WU hàng ngày lên web (/api/ca/so-cai/*).

Hỗ trợ:
  - File SO_CAI_FINAL_WU_*.xlsx (tab SO_CAI_CHI_TIET, 10 cột A–J như scripts/nap_ca.py)
  - Cả ngày dạng chuỗi (dd/mm/yyyy, yyyy-mm-dd, dd-mm-yyyy) lẫn ngày số Excel (serial float)
  - Cả bản xuất từ web (tab Chi tiết, 13 cột) nếu quản lý cần nạp lại
  - Hai chế độ:
      * gop  (mặc định): chỉ thay đúng các ngày có trong file mới, giữ nguyên mọi ngày khác
      * thay: thay toàn bộ sổ cái
  - Xem trước (dry-run) trước khi ghi, lưu lịch sử 30 lần nhập gần nhất (chỉ quản lý thấy),
    và cho phép xoá một ngày nhập nhầm.
"""
from __future__ import annotations

import base64
import datetime as dt
import html
import io
import re
import unicodedata
import zipfile
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..core.db import get_db
from ..core.deps import Me, today
from ..core.ngay import n2d
from . import models as M
from .api import ds_gv, ghi, ql_ca

router = APIRouter(prefix="/api/ca/so-cai", tags=["Đăng ký ca · Sổ cái WU"])

NGAY_DAU = dt.date(2026, 11, 2)  # ngày 0 = thứ Hai 02/11/2026
EXCEL_EPOCH = dt.date(1899, 12, 30)
MAX_FILES = 31
MAX_FILE_BYTES = 12 * 1024 * 1024  # 12 MB / file

CA = ["Sáng", "Trưa", "Chiều", "Tối", "Khuya"]
LOAI = [
    "Sửa bài",
    "Check trình độ",
    "Tâm sự",
    "Giải đáp/Xử lý vấn đề",
    "Bảo lưu",
    "Gửi tài liệu",
    "Râu ria",
]
TEN_SC = {"Thư Nguyễn": "Minh Thư", "Huy Trần": "Trần Huy"}
BO = ("NGUỒN=", "Page ", "CID=", "GIỜ_GV=", "MÃ=", "LUẬT=", "LÀM THÊM SAU 0H")


def _norm(s: object) -> str:
    txt = unicodedata.normalize("NFD", str(s or "").strip().lower())
    txt = "".join(ch for ch in txt if unicodedata.category(ch) != "Mn")
    txt = txt.replace("đ", "d")
    return re.sub(r"\s+", " ", txt).strip()


CA_MAP = {_norm(c): i for i, c in enumerate(CA)}
LOAI_MAP = {_norm(t): i for i, t in enumerate(LOAI)}
LOAI_MAP.update(
    {
        "sua bai": 0,
        "check": 1,
        "check trinh do": 1,
        "tam su": 2,
        "giai dap": 3,
        "xu ly van de": 3,
        "giai dap / xu ly van de": 3,
        "bao luu": 4,
        "gui tai lieu": 5,
        "rau ria": 6,
    }
)


def _col_idx(letters: str) -> int:
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n - 1


def _read_xlsx_sheets(raw: bytes) -> dict[str, list[list[object]]]:
    """Đọc toàn bộ các sheet của file .xlsx (XML thuần, không cần openpyxl)."""
    try:
        z = zipfile.ZipFile(io.BytesIO(raw))
    except zipfile.BadZipFile as exc:
        raise ValueError("File không đúng định dạng Excel (.xlsx)") from exc

    try:
        wb_xml = z.read("xl/workbook.xml").decode("utf-8", errors="replace")
        rels_xml = z.read("xl/_rels/workbook.xml.rels").decode("utf-8", errors="replace")
    except KeyError as exc:
        raise ValueError("File Excel thiếu cấu trúc workbook.xml") from exc

    try:
        ss_xml = z.read("xl/sharedStrings.xml").decode("utf-8", errors="replace")
        ss = [
            html.unescape("".join(re.findall(r"<t[^>]*>(.*?)</t>", si, re.S)))
            for si in re.findall(r"<si>(.*?)</si>", ss_xml, re.S)
        ]
    except KeyError:
        ss = []

    rels: dict[str, str] = {}
    for m in re.finditer(r"<Relationship [^>]*>", rels_xml):
        tag = m.group(0)
        rid_m = re.search(r'Id="([^"]+)"', tag)
        tgt_m = re.search(r'Target="([^"]+)"', tag)
        if rid_m and tgt_m:
            rels[rid_m.group(1)] = tgt_m.group(1)

    sheets: dict[str, list[list[object]]] = {}
    for name_raw, rid in re.findall(r'<(?:\w+:)?sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"', wb_xml):
        name = html.unescape(name_raw)
        target = rels.get(rid, "").lstrip("/")
        if not target:
            continue
        target = target if target.startswith("xl/") else "xl/" + target
        if target not in z.namelist():
            continue
        xml = z.read(target).decode("utf-8", errors="replace")
        row_map: dict[int, dict[int, object]] = {}
        max_col = 0
        for c in re.finditer(r'<c r="([A-Z]+)(\d+)"([^>]*?)(?:/>|>(.*?)</c>)', xml, re.S):
            col_s, row_s, attr, body = c.groups()
            ci = _col_idx(col_s)
            ri = int(row_s)
            v = re.search(r"<v>(.*?)</v>", body or "", re.S)
            if not v:
                ist = re.search(r"<is>(.*?)</is>", body or "", re.S)
                if not ist:
                    continue
                val: object = html.unescape("".join(re.findall(r"<t[^>]*>(.*?)</t>", ist.group(1), re.S)))
            else:
                raw_v = v.group(1)
                if 't="s"' in attr:
                    idx = int(raw_v)
                    val = ss[idx] if 0 <= idx < len(ss) else ""
                elif 't="str"' in attr or 't="e"' in attr or 't="b"' in attr:
                    val = html.unescape(raw_v)
                else:
                    try:
                        val = float(raw_v)
                    except ValueError:
                        val = raw_v
            row_map.setdefault(ri, {})[ci] = val
            if ci + 1 > max_col:
                max_col = ci + 1
        width = max(max_col, 10)
        sheets[name] = [[row_map[r].get(i) for i in range(width)] for r in sorted(row_map)]
    return sheets


def _gon(g: str) -> tuple[str, str, list[str]]:
    gio_m = re.search(r"GIỜ_GV=([0-9:–-]+)", g)
    gio = gio_m.group(1) if gio_m else ""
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


def _parse_date(val: object) -> dt.date | None:
    if val is None or val == "":
        return None
    if isinstance(val, (int, float)):
        n = int(val)
        if 40000 <= n <= 70000:
            return EXCEL_EPOCH + dt.timedelta(days=n)
        return None
    s = str(val).strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y", "%d.%m.%Y"):
        try:
            return dt.datetime.strptime(s, fmt).date()
        except ValueError:
            pass
    m = re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{2})", s)
    if m:
        return dt.date(2000 + int(m.group(3)), int(m.group(2)), int(m.group(1)))
    return None


def _wu_so(val: object) -> float | None:
    """18/12 Uỷ ban W1, BÍ THƯ: ô WU trống hay ghi chữ không đoán là 0, báo đúng dòng như ô lạ khác (chỉ sửa cách đọc file, không tính WU)."""
    if isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return round(float(val), 2)
    s = str(val or "").strip().replace(",", ".")
    try:
        return round(float(s), 2) if s else None
    except ValueError:
        return None


def _pick_sheet_and_header(sheets: dict[str, list[list[object]]]) -> tuple[str, list[list[object]], int, dict[str, int]]:
    """Chọn đúng tab chi tiết và dò vị trí cột theo hàng tiêu đề."""
    candidates: list[str] = []
    for name in sheets:
        if _norm(name) == "so_cai_chi_tiet":
            candidates.insert(0, name)
        elif _norm(name) in ("chi tiet", "so cai chi tiet", "so cai"):
            candidates.append(name)
    for name in sheets:
        if name not in candidates:
            candidates.append(name)

    for name in candidates:
        rows = sheets[name]
        for idx, r in enumerate(rows[:20]):
            norms = [_norm(x) for x in r]
            if not any(norms):
                continue
            has_stt = "stt" in norms
            has_ngay = any(x in ("ngay", "date") for x in norms)
            has_gv = any(x in ("giao vien", "gv") for x in norms)
            if has_stt and (has_ngay or has_gv):
                colmap: dict[str, int] = {}
                for ci, h in enumerate(norms):
                    if h in ("stt",):
                        colmap.setdefault("stt", ci)
                    elif h in ("ngay", "date"):
                        colmap.setdefault("ngay", ci)
                    elif h in ("giao vien", "gv"):
                        colmap.setdefault("gv", ci)
                    elif h == "ca":
                        colmap.setdefault("ca", ci)
                    elif h in ("gio", "gio gv", "gio_gv"):
                        colmap.setdefault("gio", ci)
                    elif h in ("hoc vien", "hv", "ten hoc vien"):
                        colmap.setdefault("hv", ci)
                    elif h in ("loai viec", "tac vu", "loai", "nhom viec"):
                        colmap.setdefault("loai", ci)
                    elif h == "wu":
                        colmap.setdefault("wu", ci)
                    elif h in ("ket qua", "kq", "trang thai"):
                        colmap.setdefault("kq", ci)
                    elif h in ("ma loi",):
                        colmap.setdefault("ma_loi", ci)
                    elif h in ("loi gv", "noi dung", "trich dan", "tin nhan gv"):
                        colmap.setdefault("loi_gv", ci)
                    elif h in ("ghi chu", "ghi chu nguoi cham", "ly do", "nhan xet"):
                        colmap.setdefault("ghi_chu", ci)
                # Định dạng gốc 10 cột (SO_CAI_CHI_TIET): STT, Ngày, GV, Ca, HV, Loại, WU, KQ, Lời GV, Ghi chú
                colmap.setdefault("ngay", 1)
                colmap.setdefault("gv", 2)
                colmap.setdefault("ca", 3)
                colmap.setdefault("hv", 4)
                colmap.setdefault("loai", 5)
                colmap.setdefault("wu", 6)
                colmap.setdefault("kq", 7)
                colmap.setdefault("loi_gv", 8)
                colmap.setdefault("ghi_chu", 9)
                return name, rows, idx, colmap
    raise ValueError("Không thấy tab SO_CAI_CHI_TIET (hoặc bảng có hàng tiêu đề STT · Ngày · Giáo viên)")


def _chuan_ten_gv(raw_name: str, staff_map: dict[str, str]) -> tuple[str, bool]:
    s = str(raw_name or "").strip()
    s = TEN_SC.get(s, s)
    hit = staff_map.get(_norm(s))
    if hit:
        return hit, True
    return s, False


def parse_so_cai_xlsx(
    raw: bytes,
    filename: str,
    staff_map: dict[str, str],
) -> dict:
    """Đọc 1 file Excel sổ cái → {gv, ngays, soViec, boQua, tenLa, tab}."""
    sheets = _read_xlsx_sheets(raw)
    tab, rows, h_idx, cm = _pick_sheet_and_header(sheets)

    def get(row: list[object], key: str):
        ci = cm.get(key)
        return row[ci] if ci is not None and ci < len(row) else None

    gv_rows: dict[str, list[list]] = {}
    ngays: set[int] = set()
    ten_la: set[str] = set()
    bo_qua = 0
    so_viec = 0
    sai: list[str] = []  # 17/12 SỞ XÂY DỰNG: ô lạ không đoán (trước gán Sáng / Râu ria / Không đạt), báo đúng dòng và không nhận cả file

    for r in rows[h_idx + 1 :]:
        stt = get(r, "stt")
        ngay_v = get(r, "ngay")
        gv_v = get(r, "gv")
        if stt is None and ngay_v is None and gv_v is None:
            continue
        # Bỏ dòng tổng cuối bảng
        if _norm(stt) in ("tong", "tong cong") or _norm(gv_v) in ("tong", "tong cong"):
            continue
        date_obj = _parse_date(ngay_v)
        if not date_obj:
            if stt is not None or gv_v:
                bo_qua += 1
            continue
        gv_raw = str(gv_v or "").strip()
        if not gv_raw:
            bo_qua += 1
            continue

        ten, known = _chuan_ten_gv(gv_raw, staff_map)
        if not known:
            ten_la.add(ten)

        stt_s = str(int(stt)) if isinstance(stt, float) and stt.is_integer() else str(stt or "").strip()
        dong_ten = f"STT {stt_s}" if stt_s else f"ngày {date_obj:%d/%m}, {ten}"
        ca_idx = CA_MAP.get(_norm(get(r, "ca")))
        loai_idx = LOAI_MAP.get(_norm(get(r, "loai")))
        wu = _wu_so(get(r, "wu"))
        kq_norm = _norm(get(r, "kq"))
        # Kết quả chỉ nhận Đạt / Đạt kèm nhắc / Không đạt. Ô trống hay "Chờ QL chốt" trước bị tính Không đạt, WU 0 (so-tay mục 5 khoản 18).
        kq_ok = "khong" in kq_norm or kq_norm.startswith("dat")
        if ca_idx is None or loai_idx is None or not kq_ok or wu is None:
            lech = [f"ca \"{get(r, 'ca') or ''}\"" if ca_idx is None else "", f"loại việc \"{get(r, 'loai') or ''}\"" if loai_idx is None else "",
                    f"kết quả \"{get(r, 'kq') or ''}\"" if not kq_ok else "", f"WU \"{get(r, 'wu') or ''}\"" if wu is None else ""]
            sai.append(f"{dong_ten}: " + ", ".join(x for x in lech if x))
            continue
        ghi_raw = str(get(r, "ghi_chu") or "").strip()
        gio, ghi_txt, ma = _gon(ghi_raw)
        if not gio and "gio" in cm:
            gio = str(get(r, "gio") or "").strip()
        if "ma_loi" in cm and get(r, "ma_loi"):
            extra = [x.strip() for x in str(get(r, "ma_loi")).split(",") if x.strip()]
            ma = sorted(set(ma) | set(extra))

        is_nhac = ("nhac" in kq_norm) or ("NHAC" in ma)
        is_khong = "khong" in kq_norm
        st = 0 if is_khong else (2 if is_nhac else 1)
        if st == 0:
            wu = 0.0
        ma = [m for m in ma if m != "NHAC"]
        hv = str(get(r, "hv") or "").strip()
        d = (date_obj - NGAY_DAU).days
        ngays.add(d)

        dong: list = [d, ca_idx, loai_idx, wu, st, hv, gio, ghi_txt if st != 1 else ghi_txt[:110], ma]
        if st != 1:
            dong.append(str(get(r, "loi_gv") or "").strip()[:600])
        gv_rows.setdefault(ten, []).append(dong)
        so_viec += 1

    if sai:
        raise ValueError(f"File {filename} có {len(sai)} dòng chưa nhận được (chỉ nhận ca Sáng/Trưa/Chiều/Tối/Khuya, loại việc trong danh sách, "
                         f"kết quả Đạt / Đạt kèm nhắc / Không đạt, WU là số). Chưa nhập gì. " + "; ".join(sai[:5]) + ("…" if len(sai) > 5 else ""))
    if so_viec == 0:
        raise ValueError(f"File {filename} không có dòng dữ liệu hợp lệ nào trong tab {tab}")

    return {
        "ten": filename,
        "tab": tab,
        "gv": gv_rows,
        "ngays": sorted(ngays),
        "soViec": so_viec,
        "boQua": bo_qua,
        "tenLa": sorted(ten_la),
    }


def _dmy(day_idx: int) -> str:
    return (NGAY_DAU + dt.timedelta(days=day_idx)).strftime("%d/%m/%Y")


def _dm(day_idx: int) -> str:
    return (NGAY_DAU + dt.timedelta(days=day_idx)).strftime("%d/%m")


def _khoang_txt(ngays) -> str:
    """Các ngày thật, gom ngày liền nhau: [7..12, 25..46] → "09/11–14/11, 27/11–18/12" (19/12: trước ghi min–max, lẫn cả ngày không có trong lượt)."""
    ds = sorted(set(ngays))
    if not ds:
        return ""
    doan, dau, cuoi = [], ds[0], ds[0]
    for d in ds[1:]:
        if d == cuoi + 1:
            cuoi = d
            continue
        doan.append((dau, cuoi))
        dau = cuoi = d
    doan.append((dau, cuoi))
    return ", ".join(_dm(a) if a == b else f"{_dm(a)}–{_dm(b)}" for a, b in doan)


def _tom_tat_gv(gv_rows: dict[str, list[list]]) -> dict:
    theo_gv = []
    tong_viec = tong_dat = tong_nhac = tong_khong = 0
    tong_wu = 0.0
    for ten in sorted(gv_rows):
        ds = gv_rows[ten]
        v = len(ds)
        dat = sum(1 for x in ds if x[4] != 0)
        nhac = sum(1 for x in ds if x[4] == 2)
        khong = sum(1 for x in ds if x[4] == 0)
        wu = round(sum(float(x[3] or 0) for x in ds), 2)
        tong_viec += v
        tong_dat += dat
        tong_nhac += nhac
        tong_khong += khong
        tong_wu = round(tong_wu + wu, 2)
        theo_gv.append({"ten": ten, "viec": v, "dat": dat, "nhac": nhac, "khong": khong, "wu": wu})
    return {
        "soViec": tong_viec,
        "soDat": tong_dat,
        "soNhac": tong_nhac,
        "soKhong": tong_khong,
        "tongWu": tong_wu,
        "theoGv": theo_gv,
    }


def _gop_so_cai(cu: dict | None, moi_gv: dict[str, list[list]], ngays_moi: set[int], che_do: str) -> dict:
    gv_out: dict[str, list[list]] = {}
    if che_do == "gop" and cu and isinstance(cu.get("gv"), dict):
        for ten, ds in cu["gv"].items():
            giu = [x for x in ds if x and x[0] not in ngays_moi]
            if giu:
                gv_out[ten] = giu
    for ten, ds in moi_gv.items():
        gv_out.setdefault(ten, []).extend(ds)
    for ten, ds in gv_out.items():
        ds.sort(key=lambda x: (x[0], x[1], str(x[6] or "")))

    all_days = [x[0] for ds in gv_out.values() for x in ds]
    if not all_days:
        return {}
    return {
        "tu": min(all_days),
        "den": max(all_days),
        "nguon": "Sổ cái audit WU · nhập trên web",
        "ca": CA,
        "loai": LOAI,
        "gv": gv_out,
    }


def _ngay_co_san(cu: dict | None) -> set[int]:
    if not cu or not isinstance(cu.get("gv"), dict):
        return set()
    return {x[0] for ds in cu["gv"].values() for x in ds if x}


# ---------------------------------------------------------------- API schemas
class FileIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    content_b64: str = Field(min_length=1)


class NhapIn(BaseModel):
    files: list[FileIn] = Field(min_length=1, max_length=MAX_FILES)
    cheDo: Literal["gop", "thay"] = "gop"
    nguon: str = Field(default="", max_length=120)


class XoaNgayIn(BaseModel):
    ngays: list[int] = Field(min_length=1, max_length=60)


def _staff_map(db: Session) -> dict[str, str]:
    m: dict[str, str] = {}
    for p in ds_gv(db):
        m[_norm(p.name)] = p.name
        if p.short_name:
            m[_norm(p.short_name)] = p.name
    return m


def _doc_cac_file(files: list[FileIn], staff_map: dict[str, str]) -> tuple[dict[str, list[list]], set[int], list[dict], list[str]]:
    gv_all: dict[str, list[list]] = {}
    ngays_all: set[int] = set()
    ket_qua_file: list[dict] = []
    canh_bao: list[str] = []
    ten_la_all: set[str] = set()

    for f in files:
        if not f.name.lower().endswith(".xlsx"):
            raise HTTPException(400, f"Chỉ nhận file Excel .xlsx (file {f.name} không đúng định dạng)")
        try:
            raw = base64.b64decode(f.content_b64, validate=True)
        except Exception as exc:
            raise HTTPException(400, f"Không đọc được nội dung file {f.name}") from exc
        if len(raw) > MAX_FILE_BYTES:
            raise HTTPException(400, f"File {f.name} vượt quá 12 MB")
        try:
            parsed = parse_so_cai_xlsx(raw, f.name, staff_map)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc

        for ten, ds in parsed["gv"].items():
            gv_all.setdefault(ten, []).extend(ds)
        ngays_all.update(parsed["ngays"])
        ten_la_all.update(parsed["tenLa"])
        ket_qua_file.append(
            {
                "ten": parsed["ten"],
                "tab": parsed["tab"],
                "soViec": parsed["soViec"],
                "boQua": parsed["boQua"],
                "ngay": [_dmy(d) for d in parsed["ngays"]],
            }
        )
        if parsed["boQua"]:
            canh_bao.append(f"{parsed['ten']}: bỏ qua {parsed['boQua']} dòng thiếu ngày hoặc tên GV.")

    if ten_la_all:
        canh_bao.append("Tên GV chưa khớp danh sách nhân sự: " + ", ".join(sorted(ten_la_all)) + " (vẫn lưu nguyên tên).")
    return gv_all, ngays_all, ket_qua_file, canh_bao


@router.post("/xem-truoc")
def xem_truoc(body: NhapIn, db: Session = Depends(get_db), _me: Me = Depends(ql_ca)):
    gv_all, ngays_all, files_kq, canh_bao = _doc_cac_file(body.files, _staff_map(db))
    sc = db.get(M.CaNguon, "so-cai")
    cu = sc.data if sc else None
    da_co = _ngay_co_san(cu)
    ngay_ghi_de = sorted(ngays_all & da_co) if body.cheDo == "gop" else sorted(da_co)
    ngay_moi = sorted(ngays_all - da_co)

    if body.cheDo == "gop" and ngay_ghi_de:
        canh_bao.append(f"Ghi đè {len(ngay_ghi_de)} ngày đã có sẵn: {', '.join(_dm(d) for d in ngay_ghi_de[:8])}{'…' if len(ngay_ghi_de) > 8 else ''}.")
    elif body.cheDo == "thay" and da_co:
        canh_bao.append(f"Chế độ Thay toàn bộ sẽ xoá {len(da_co)} ngày cũ và thay bằng {len(ngays_all)} ngày trong file vừa chọn.")

    tom = _tom_tat_gv(gv_all)
    return {
        "ok": True,
        "cheDo": body.cheDo,
        "files": files_kq,
        "ngayTu": _dmy(min(ngays_all)),
        "ngayDen": _dmy(max(ngays_all)),
        "soNgay": len(ngays_all),
        "ngayTxt": _khoang_txt(ngays_all),
        "ngays": sorted(ngays_all),
        "ngayMoi": [_dm(d) for d in ngay_moi],
        "ngayGhiDe": [_dm(d) for d in ngay_ghi_de],
        "canhBao": canh_bao,
        **tom,
    }


@router.post("/nhap")
def nhap_so_cai(body: NhapIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    gv_all, ngays_all, files_kq, canh_bao = _doc_cac_file(body.files, _staff_map(db))
    sc = db.get(M.CaNguon, "so-cai")
    cu = dict(sc.data) if sc and isinstance(sc.data, dict) else None
    moi = _gop_so_cai(cu, gv_all, ngays_all, body.cheDo)
    if body.nguon.strip():
        moi["nguon"] = body.nguon.strip()
    elif cu and cu.get("nguon") and body.cheDo == "gop":
        moi["nguon"] = cu["nguon"]

    tom = _tom_tat_gv(gv_all)
    now = dt.datetime.now()
    lich_su = list((cu or {}).get("lichSu") or [])
    lich_su.insert(
        0,
        {
            "luc": now.strftime("%d/%m/%Y %H:%M"),
            "ai": me.name,
            "cheDo": body.cheDo,
            "files": [f["ten"] for f in files_kq],
            "ngays": sorted(ngays_all),
            "ngayTxt": _khoang_txt(ngays_all),
            "soViec": tom["soViec"],
            "tongWu": tom["tongWu"],
        },
    )
    moi["lichSu"] = lich_su[:30]

    if cu:  # 17/12 SỞ XÂY DỰNG: giữ bản ngay trước lần ghi này để lấy lại được nếu nhập nhầm (Thay toàn bộ, gộp sai file)
        db.merge(M.CaNguon(ten="so-cai-truoc", data=cu, nap_luc=now))
    db.merge(M.CaNguon(ten="so-cai", data=moi, nap_luc=now))
    che_txt = "gộp theo ngày" if body.cheDo == "gop" else "thay toàn bộ"
    ngay_txt = _khoang_txt(ngays_all)
    ghi(
        db,
        T,
        me.label,
        f"Nhập sổ cái audit WU ({che_txt}) · {ngay_txt} · {len(files_kq)} file · {tom['soViec']} việc · {tom['tongWu']} WU",
    )
    db.commit()
    return {
        "ok": True,
        "cheDo": body.cheDo,
        "ngayTu": _dmy(moi["tu"]),
        "ngayDen": _dmy(moi["den"]),
        "daNhapNgay": ngay_txt,
        "canhBao": canh_bao,
        **tom,
    }


@router.post("/xoa-ngay")
def xoa_ngay_so_cai(body: XoaNgayIn, db: Session = Depends(get_db), me: Me = Depends(ql_ca), T: int = Depends(today)):
    sc = db.get(M.CaNguon, "so-cai")
    if not sc or not isinstance(sc.data, dict):
        raise HTTPException(404, "Chưa có sổ cái nào để xoá")
    bo = set(body.ngays)
    cu = dict(sc.data)
    gv_out: dict[str, list[list]] = {}
    da_xoa = 0
    for ten, ds in (cu.get("gv") or {}).items():
        giu = [x for x in ds if x and x[0] not in bo]
        da_xoa += len(ds) - len(giu)
        if giu:
            gv_out[ten] = giu
    if da_xoa == 0:
        raise HTTPException(404, "Không có dữ liệu nào thuộc ngày đã chọn")

    ngay_txt = _khoang_txt(bo)
    db.merge(M.CaNguon(ten="so-cai-truoc", data=dict(sc.data), nap_luc=dt.datetime.now()))  # bản trước khi xoá, lấy lại được
    all_days = [x[0] for ds in gv_out.values() for x in ds]
    if not all_days:
        db.delete(sc)
    else:
        cu["gv"] = gv_out
        cu["tu"] = min(all_days)
        cu["den"] = max(all_days)
        lich_su = list(cu.get("lichSu") or [])
        lich_su.insert(
            0,
            {
                "luc": dt.datetime.now().strftime("%d/%m/%Y %H:%M"),
                "ai": me.name,
                "cheDo": "xoa",
                "files": [],
                "ngays": sorted(bo),
                "ngayTxt": ngay_txt,
                "soViec": -da_xoa,
                "tongWu": 0,
            },
        )
        cu["lichSu"] = lich_su[:30]
        db.merge(M.CaNguon(ten="so-cai", data=cu, nap_luc=dt.datetime.now()))

    ghi(db, T, me.label, f"Xoá dữ liệu sổ cái audit WU ngày {ngay_txt} ({da_xoa} việc)", True)
    db.commit()
    return {"ok": True, "daXoa": da_xoa, "conLai": bool(all_days)}
