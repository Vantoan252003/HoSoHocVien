"""Đọc sheet Sales (xlsx tải về máy) thành danh sách Don. Chỉ đọc, không cần thư viện ngoài.

Mỗi tab quý xếp cột hơi khác nhau nên dò cột theo TÊN tiêu đề ở dòng 2, không theo số thứ tự.
Cột Ngày chỉ ghi ở dòng đầu mỗi ngày, các dòng dưới lấy theo. Không dùng dòng cộng sẵn của sheet (sót vài đơn ngoài vùng cộng)."""
from __future__ import annotations

import datetime as dt
import re
import unicodedata
import zipfile
from dataclasses import dataclass
from pathlib import Path
from xml.etree.ElementTree import iterparse

TU_NAM = 2024  # hai quý đầu 2023 xếp cột khác hẳn
CHUA_GHI = "Chưa ghi"
_TAB = re.compile(r"(ONLINE|VIDEO CALL) quý\s*([1-4])\s*/?\s*(\d{4})")
_LOAI = {"khách mới": "moi", "khách quay lại": "lai"}
_R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


class LoiDoc(Exception):
    """File không đọc được hoặc đổi cấu trúc. Nội dung lỗi không chứa dữ liệu khách."""


@dataclass
class Don:
    """Một đơn đã chốt. `khach` (SĐT, Gmail) chỉ dùng trong bộ nhớ để nối các lần mua, không ghi ra file."""

    ngay: dt.date
    mang: str  # O = Online · V = Video call · S = Sách
    loai: str  # moi / lai / "" (Sách không chia)
    tien: int
    ai: str
    giao: str
    goi: str
    kenh: str
    khu_vuc: str
    gv: str
    tk: str
    tab: str
    dong: int
    khach: tuple[str, ...] = ()


# ------------------------------------------------------------------ xlsx
def _ten(e) -> str:
    return e.tag.rsplit("}", 1)[-1]


def _chu_cua(e) -> str:
    """Chữ của một ô (bỏ phần phiên âm rPh)."""
    out = []
    for x in e:
        k = _ten(x)
        if k == "t":
            out.append(x.text or "")
        elif k == "r":
            out += [y.text or "" for y in x if _ten(y) == "t"]
    return "".join(out)


def _cot(ref: str) -> int:
    n = 0
    for c in ref:
        if not c.isalpha():
            break
        n = n * 26 + ord(c) - 64
    return n - 1


def _dong(z: zipfile.ZipFile, path: str, chung: list[str]):
    """Lần lượt (số dòng, {cột: giá trị}) của một tab."""
    with z.open(path) as f:
        so = 0
        for _, row in iterparse(f):
            if _ten(row) != "row":
                continue
            so = int(row.get("r") or so + 1)
            o: dict[int, object] = {}
            for i, c in enumerate(row):
                t, v, cot = c.get("t"), None, _cot(c.get("r") or "") if c.get("r") else i
                for x in c:
                    k = _ten(x)
                    if k == "v" and x.text is not None:
                        v = chung[int(x.text)] if t == "s" else x.text if t in ("str", "e", "b", "d") else float(x.text)
                    elif k == "is":
                        v = _chu_cua(x)
                if v is not None and t != "e":
                    o[cot] = v
            row.clear()
            yield so, o


def _mo(z: zipfile.ZipFile) -> tuple[dict[str, str], list[str]]:
    """({tên tab: file}, bảng chữ dùng chung)."""
    rel, tab, chung = {}, {}, []
    with z.open("xl/_rels/workbook.xml.rels") as f:
        for _, e in iterparse(f):
            if _ten(e) == "Relationship":
                t = e.get("Target", "")
                rel[e.get("Id")] = t.lstrip("/") if t.startswith("/") else "xl/" + t
    with z.open("xl/workbook.xml") as f:
        for _, e in iterparse(f):
            if _ten(e) == "sheet":
                tab[e.get("name", "").strip()] = rel.get(e.get(_R), "")
    if "xl/sharedStrings.xml" in z.namelist():
        with z.open("xl/sharedStrings.xml") as f:
            for _, e in iterparse(f):
                if _ten(e) == "si":
                    chung.append(_chu_cua(e))
                    e.clear()
    return tab, chung


# ------------------------------------------------------------------ chuẩn hoá
def chu(v) -> str:
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return re.sub(r"\s+", " ", re.sub(r"_x[0-9A-Fa-f]{4}_", " ", str(v))).strip()


def so(v) -> int:
    """Tiền: số, hoặc chữ kiểu "2.800.000đ" / "0đ"."""
    if isinstance(v, (int, float)):
        return round(v)
    t = re.sub(r"[^\d-]", "", str(v or ""))
    return int(t) if re.fullmatch(r"-?\d+", t) else 0


def ngay(v) -> dt.date | None:
    if isinstance(v, (int, float)):
        return dt.date(1899, 12, 30) + dt.timedelta(days=int(v)) if 36526 <= v <= 73050 else None  # 2000–2100
    m = re.match(r"\s*(\d{1,2})/(\d{1,2})/(\d{4})", str(v or ""))
    try:
        return dt.date(int(m[3]), int(m[2]), int(m[1])) if m else None
    except ValueError:
        return None


def khong_dau(s: str) -> str:
    s = unicodedata.normalize("NFD", s.replace("đ", "d").replace("Đ", "D"))
    return "".join(c for c in s if not unicodedata.combining(c))


def _ghi(v) -> str:
    """Ô phân loại: trống, "-", "Không" đều là chưa ghi."""
    t = chu(v)
    return CHUA_GHI if t.lower() in ("", "-", "không") else t


def tai_khoan(v) -> str:
    """Tên tài khoản ngân hàng: bỏ dấu, viết hoa đầu chữ, để "KIM LAN" và "KIM LÂN" về một. Thứ khác (ví, tiền mặt…) giữ nguyên chữ."""
    t = chu(v)
    if not t:
        return CHUA_GHI
    dau, *sau = t.split(" ")
    if not (2 <= len(sau) and dau.isupper() and dau.isalpha() and all(w.isalpha() for w in sau)):
        return t
    return " ".join([dau, *(khong_dau(w).capitalize() for w in sau)])


def giao_vien(v) -> str:
    """Một người thì giữ tên; nhiều người thì gộp, không giữ phần ghi tên học viên trong ngoặc."""
    ten = {f"{a.lower()} {b}" for a, b in re.findall(r"\b([Cc]ô|[Tt]hầy)\s+(\w+\s+\w+)", re.sub(r"\([^)]*\)", " , ", chu(v)))}
    return ten.pop() if len(ten) == 1 else "Nhiều giáo viên" if ten else "Chưa xếp"


def _goi(v) -> str:
    t = chu(v)
    return f"{t} buổi" if t.isdigit() else t or CHUA_GHI



def _khach(*xs) -> tuple[str, ...]:
    out = []
    for x in xs:
        t = chu(x).lower()
        if "@" in t:
            out.append(t)
        elif len(s := re.sub(r"\D", "", t)) >= 9:
            out.append(s[-9:])  # 0912…, +84912… về một
    return tuple(out)


# ------------------------------------------------------------------ đọc
_BAT_BUOC = {
    "O": ("ngày", "người chốt", "tình trạng", "phân loại", "thời lượng", "thành tiền", "ngân hàng nhận", "nguồn", "khu vực"),
    "V": ("ngày", "người chốt", "tình trạng", "phân loại", "số buổi", "thành tiền", "ngân hàng nhận", "nguồn", "khu vực", "giáo viên hướng dẫn"),
    "S": ("ngày", "người chốt", "tình trạng", "sản phẩm", "thành tiền", "ngân hàng nhận"),
}


def doc(path: Path) -> list[Don]:
    """Mọi đơn từ 01/01/TU_NAM. Tab thiếu cột cần dùng thì báo lỗi, không đoán."""
    try:
        z = zipfile.ZipFile(path)
    except (OSError, zipfile.BadZipFile):
        raise LoiDoc("file sheet Sales hỏng hoặc đang tải dở") from None
    out: list[Don] = []
    with z:
        tabs, chung = _mo(z)
        for ten, file in tabs.items():
            m = _TAB.fullmatch(ten)
            if not (m and int(m[3]) >= TU_NAM) and ten.upper() != "SÁCH":
                continue
            out += _doc_tab(z, file, chung, ten, m[1][0] if m else "S")
    if not out:
        raise LoiDoc("không thấy tab doanh thu nào")
    return out


def _doc_tab(z, file: str, chung: list[str], ten: str, mang: str) -> list[Don]:
    cot: dict[str, int] = {}
    hien: dt.date | None = None
    out = []
    for i, r in _dong(z, file, chung):
        if i < 2:
            continue
        if i == 2:
            for k, v in r.items():
                cot.setdefault(chu(v).lower(), k)
            for k in [k for k in cot if k.startswith("địa chỉ gmail")]:
                cot.setdefault("gmail", cot[k])
            if thieu := [k for k in _BAT_BUOC[mang] if k not in cot]:
                raise LoiDoc(f'tab "{ten}" không thấy cột {", ".join(thieu)}')
            continue
        if not cot:
            raise LoiDoc(f'tab "{ten}" không có dòng tiêu đề')
        o = lambda k: r.get(cot[k]) if k in cot else None  # noqa: E731, B023
        hien = ngay(o("ngày")) or hien
        loai = _LOAI.get(chu(o("phân loại")).lower(), "") if mang != "S" else ""
        if hien is None or hien.year < TU_NAM or (not loai if mang != "S" else not chu(o("sản phẩm"))):
            continue
        out.append(Don(
            ngay=hien, mang=mang, loai=loai, tien=so(o("thành tiền")), ai=chu(o("người chốt")) or CHUA_GHI, giao=chu(o("tình trạng")) or CHUA_GHI,
            goi=_goi(o("thời lượng" if mang == "O" else "số buổi")) if mang != "S" else chu(o("sản phẩm")),
            kenh=_ghi(o("nguồn")) if mang != "S" else "", khu_vuc=_ghi(o("khu vực")) if mang != "S" else "",
            gv=giao_vien(o("giáo viên hướng dẫn")) if mang == "V" else "", tk=tai_khoan(o("ngân hàng nhận")), tab=ten, dong=i,
            khach=_khach(o("sđt"), o("gmail")),
        ))
    return out
