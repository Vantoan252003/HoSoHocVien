"""Luật Đăng ký ca Quản lý sửa được (BÍ THƯ chốt 20/12, lời thầy: "cho module bên quản lý có thể manipulate luôn ... xác nhận một cái
thì mô tả này cũng đổi theo").

5 luật: số lần tự duyệt, tổng số lần xin đổi giờ, số giờ mỗi lần gửi, giờ hạn gửi lịch Chủ Nhật, số người cần mỗi ca.
Lưu ở bảng cài đặt có sẵn ho_so_cai_dat, khoá "ca-luat" (không thêm bảng, cột). Chưa có dòng thì dùng mặc định trong luat.py.
Áp ngay từ lúc xác nhận, không hồi tố: lượt đã dùng trong tuần vẫn tính, lịch đã lưu không đổi.
Câu mô tả dựng ở đây từ số đang áp; web chỉ hiện câu nhận được (một nguồn). Luật cố định (hệ số, vào sớm, nghỉ sớm) vẫn có câu, không có ô sửa.
"""
from __future__ import annotations

import datetime as dt

from fastapi import HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core import models as CM
from ..ho_so.chuyen import HoSoCaiDat
from .ca_truc import VAO_SOM_TOI_DA
from .luat import CA, DOI_MOI_LAN, HAN_GIO, LUOT_TOI_DA, LUOT_TU_DUYET, MOC_VUOT

KHOA = "ca-luat"
VIEC = "ca-luat"  # dòng nhật ký (audit_log.action) của việc sửa luật
MAC_DINH = {"tuDuyet": LUOT_TU_DUYET, "toiDa": LUOT_TOI_DA, "moiLan": DOI_MOI_LAN, "hanGio": HAN_GIO, "can": [c["can"] for c in CA]}
GIOI_HAN = {"toiDa": (0, 20), "moiLan": (1, 40), "hanGio": (0, 23), "can": (1, 10)}  # tuDuyet: 0 … toiDa
HOAN_TAC = dt.timedelta(seconds=30)  # web cho Hoàn tác 10 giây; máy chủ chừa thêm cho đường truyền
VAO_SOM_HOI_PHUT = 45  # cố định, khớp SOM_HOI của Trợ lý (copilot/server/checklist.mjs); sửa được thì làm cùng SGD (BÍ THƯ 20/12 c)
TEN = {"tuDuyet": "Số lần web tự duyệt mỗi tuần", "toiDa": "Tổng số lần xin đổi giờ mỗi tuần", "moiLan": "Số giờ thêm hoặc bỏ tối đa mỗi lần",
       "hanGio": "Giờ hạn gửi lịch Chủ Nhật"}


class LuatIn(BaseModel):
    tuDuyet: int
    toiDa: int
    moiLan: int
    hanGio: int
    can: list[int]


def _hop_le(v: dict) -> bool:
    try:
        ok = all(isinstance(v[k], int) and not isinstance(v[k], bool) for k in ("tuDuyet", "toiDa", "moiLan", "hanGio"))
        return ok and isinstance(v["can"], list) and len(v["can"]) == len(CA) and all(isinstance(x, int) for x in v["can"])
    except (KeyError, TypeError):
        return False


def doc(db: Session) -> dict:
    """Luật đang áp. Dòng lưu hỏng hay thiếu thì dùng mặc định (không bao giờ để web không có luật)."""
    r = db.get(HoSoCaiDat, KHOA)
    v = (r.value or {}).get("luat") if r else None
    return {**MAC_DINH, "can": list(MAC_DINH["can"])} if not (isinstance(v, dict) and _hop_le(v)) else {k: v[k] for k in MAC_DINH}


def kiem(b: LuatIn) -> dict:
    v = b.model_dump()
    lo, hi = GIOI_HAN["toiDa"]
    if not lo <= v["toiDa"] <= hi:
        raise HTTPException(422, f"Tổng số lần xin đổi giờ phải từ {lo} tới {hi}.")
    if not 0 <= v["tuDuyet"] <= v["toiDa"]:
        raise HTTPException(422, f"Số lần web tự duyệt phải từ 0 tới {v['toiDa']} (không quá tổng số lần).")
    lo, hi = GIOI_HAN["moiLan"]
    if not lo <= v["moiLan"] <= hi:
        raise HTTPException(422, f"Số giờ mỗi lần gửi phải từ {lo} tới {hi}.")
    lo, hi = GIOI_HAN["hanGio"]
    if not lo <= v["hanGio"] <= hi:
        raise HTTPException(422, f"Giờ hạn gửi phải từ {lo} tới {hi}.")
    lo, hi = GIOI_HAN["can"]
    if len(v["can"]) != len(CA) or any(not lo <= x <= hi for x in v["can"]):
        raise HTTPException(422, f"Số người cần mỗi ca phải từ {lo} tới {hi}, không để trống ca nào.")
    return v


# ---------------------------------------------------------------- câu mô tả
def _lan_dau(d: int) -> str:
    return "Lần đầu" if d == 1 else f"{d} lần đầu"


def _lan(a: int, b: int) -> str:
    return f"Lần {a}" if a == b else f"Lần {a}–{b}"


def cau_doi_gio(L: dict) -> str:
    t, d, m = L["toiDa"], L["tuDuyet"], L["moiLan"]
    if t == 0:
        s = "Không xin đổi giờ trên web được. Cần đổi thì nhắn Quản lý duyệt thủ công."
    else:
        s = f"Mỗi tuần xin đổi giờ được {t} lần."
        if d == 0:
            s += " Lần nào cũng chờ Quản lý duyệt."
        elif d >= t:
            s += " Web tự duyệt, lịch đổi ngay." if t == 1 else f" Web tự duyệt cả {t} lần, lịch đổi ngay."
        else:
            s += f" {_lan_dau(d)} web tự duyệt, lịch đổi ngay. {_lan(d + 1, t)} chờ Quản lý duyệt."
        s += f" Mỗi lần thêm hoặc bỏ tối đa {m} giờ."
        if d < t:
            s += " Bị từ chối vẫn tính lượt, tự rút thì không."
    return s + " Giờ đã qua hoặc đang chạy không xin đổi được."


def cau_han(L: dict) -> str:
    return f"Gửi lịch tuần sau trước {L['hanGio']}:00 Chủ Nhật. Gửi sau giờ này vẫn được nhưng ghi là gửi trễ."


def cau_can(L: dict) -> str:
    nhom: dict[int, list[str]] = {}
    for c, n in zip(CA, L["can"]):
        nhom.setdefault(n, []).append(c["ten"])
    if len(nhom) == 1:
        return f"Mỗi giờ cần {L['can'][0]} người, ở mọi ca."
    cau = [f"Ca {', '.join(ten)} cần {n} người" + (" mỗi giờ" if i == 0 else "") + "." for i, (n, ten) in enumerate(nhom.items())]
    return " ".join(cau)


def mo_ta(L: dict) -> dict:
    return {
        "doiGio": cau_doi_gio(L),
        "han": cau_han(L),
        "can": cau_can(L),
        # cố định (BÍ THƯ 20/12 a): vẫn hiện trong "?", không có ô sửa
        "heSo": f"Ca Chiều tính x1.5. Sau mốc {MOC_VUOT} giờ trong tuần, mỗi giờ cộng thêm 0.5 (ca thường x1.5, Ca Chiều x2.0). Các giờ trước mốc không tính lại.",
        "nghiSom": "Chỉ xin được khi đang trong giờ làm, phải ghi lý do, Quản lý duyệt. Không tính lượt đổi giờ.",
        "vaoSom": f"Vào ca sớm (bấm trên Trợ lý) tối đa {VAO_SOM_TOI_DA} tiếng. Sớm hơn {VAO_SOM_HOI_PHUT} phút thì chọn Bắt đầu luôn (không cộng giờ) hoặc gửi Quản lý duyệt thêm giờ.",
    }


def _gio(h: int) -> str:
    return f"{h}:00"


def doi_txt(cu: dict, moi: dict) -> list[str]:
    out = [f"{TEN[k]}: {(_gio if k == 'hanGio' else str)(cu[k])} → {(_gio if k == 'hanGio' else str)(moi[k])}"
           for k in ("tuDuyet", "toiDa", "moiLan", "hanGio") if cu[k] != moi[k]]
    out += [f"Người cần Ca {c['ten']}: {a} → {b}" for c, a, b in zip(CA, cu["can"], moi["can"]) if a != b]
    return out


# ---------------------------------------------------------------- ghi
def luu(db: Session, me_label: str, moi: dict, ghi) -> list[str]:
    """Áp luật mới ngay (không hồi tố). Trả các dòng đổi; không đổi gì thì không ghi, không ghi nhật ký."""
    cu = doc(db)
    doi = doi_txt(cu, moi)
    if not doi:
        return []
    r = db.get(HoSoCaiDat, KHOA) or HoSoCaiDat(key=KHOA, value={})
    r.value, r.updated_by = {"luat": moi, "truoc": cu, "ai": me_label, "luc": dt.datetime.now().isoformat(timespec="seconds")}, me_label
    db.merge(r)
    ghi("Sửa luật Đăng ký ca: " + "; ".join(doi))
    return doi


def hoan_tac(db: Session, me_label: str, ghi) -> None:
    r = db.get(HoSoCaiDat, KHOA)
    v = dict(r.value or {}) if r else {}
    try:
        luc = dt.datetime.fromisoformat(v.get("luc") or "")
    except ValueError:
        luc = None
    if not v.get("truoc") or v.get("ai") != me_label or luc is None or dt.datetime.now() - luc > HOAN_TAC:
        raise HTTPException(409, "Quá thời gian hoàn tác, hoặc không phải người vừa sửa.")
    cu = doc(db)
    r.value, r.updated_by = {"luat": v["truoc"]}, me_label
    ghi("Hoàn tác sửa luật Đăng ký ca: " + "; ".join(doi_txt(cu, v["truoc"])))


def lich_su(db: Session, luc_txt) -> list[dict]:
    rows = db.scalars(select(CM.AuditLog).where(CM.AuditLog.action == VIEC).order_by(CM.AuditLog.id.desc()).limit(30))
    return [{"tm": luc_txt(x.at), "ai": x.actor.split(" · ")[0], "viec": x.detail} for x in rows]
