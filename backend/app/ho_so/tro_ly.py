"""Nối với Trợ lý (máy chủ copilot, cổng 8787) theo kiểu CHỈ ĐỌC, chạy song song với bản HTML cũ.

Máy chủ Trợ lý đọc Pancake rồi ghi file .json cạnh bản HTML cũ. Ở đây đọc lại các file đó:
  xac-nhan-nhac.json  máy thấy tin nhắc trên Pancake (đèn xanh = đã hoàn thành)
  nhac-tay.json       CSKH tự đánh dấu hoàn thành / để lại hôm nay (dùng chung với bản cũ)
  thieu-ma.json       khoá chưa có mã trong ghi chú Pancake
  de-xuat-bl.json     tin học viên xin bảo lưu        → nạp vào bảng reservation_suggestions
  gia-han.json        dấu hiệu gia hạn trên Pancake    → nạp vào bảng renewal_signals
  tien-do.json        tiến độ bài học                  → nạp vào các bảng curriculum/progress
  tag-bao-luu.json    máy tập gắn / tháo tag Bảo lưu (chỉ báo, 02/12)   → tag_bao_luu.py
  dong-hanh.json      mã khoá được lên Khoá Đồng Hành (12/12)          → dong_hanh.py
  dong-bo.json        cảnh báo đồng bộ sheet cho quản lý (06/12)       → canh_dong_bo.py

Gửi sang máy chủ Trợ lý hai thứ: dấu bấm tay của CSKH (/api/nhac-tay), đúng chỗ bản cũ đang lưu, để hai bản thấy cùng một dấu;
và các đợt bảo lưu của một mã khoá mỗi lần web lưu bảo lưu (/api/bao-luu-doi, 14/12). Không gửi gì cho tiện ích, không ghi Pancake, không ghi sheet.
"""
from __future__ import annotations

import datetime as dt
import json
import re
import logging
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from sqlalchemy import delete, insert
from sqlalchemy.orm import Session

from . import models as M
from ..core.config import get_settings

log = logging.getLogger("tro_ly")

LIVE_FILES = {"xn": "xac-nhan-nhac.json", "nt": "nhac-tay.json", "tm": "thieu-ma.json", "pd": "phieu/ds.json", "pm": "phieu/moi.json", "tg": "tag-bao-luu.json"}
PHIEU_TEN = re.compile(r"^[A-Z]\d{5}(?: \(\d{1,2}W\))?(?:-moi)?(?:-\d{1,2}\.png|\.pdf|\.html)$")
TABLE_FILES = {"dx": "de-xuat-bl.json", "gh": "gia-han.json", "td": "tien-do.json"}
CACH = {"mau": "câu mẫu", "tu": "từ khoá", "ai": "AI đọc", "hv": "học viên tự gửi bài"}

_lock = threading.Lock()
_state: dict[str, Any] = {"checked": 0.0, "mtimes": {}, "live": {"xn": {}, "nt": {}, "nt_bo": {}, "tm": {}, "pd": {}, "pm": {}, "tg": None, "meta": {}}, "ver": 0}
CHECK_EVERY = 15  # giây


def folder() -> Path | None:
    d = get_settings().tro_ly_dir.strip()
    p = Path(d) if d else None
    return p if p and p.is_dir() else None


def _mtime(p: Path) -> float:
    try:
        return p.stat().st_mtime
    except OSError:
        return 0.0


def _read(p: Path) -> Any:
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


# ------------------------------------------------------------------ đổi qua lại khoá việc giữa hai bản
def old_key(h, key: str) -> str:
    """Khoá việc theo cách bản cũ ghi: hoc, l1@<số ngày>, l2@<số ngày>, kh@<số ngày>, bl<thứ tự đợt>."""
    if key == "hoc":
        return key
    if key[:3] in ("l1@", "l2@", "kh@"):
        from .engine import d2n_iso

        n = d2n_iso(key[3:])
        return f"{key[:3]}{n}" if n is not None else key
    if key.startswith("bl:"):
        rid = int(key[3:])
        ids = sorted(r.id for r in h.res)
        return f"bl{ids.index(rid)}" if rid in ids else key
    return key


# ------------------------------------------------------------------ tin Sales đã gửi lúc tạo hồ sơ (19/12 thầy, câu 17)
BO_TAI_LIEU = ("gtl1", "gtl2", "gtl3", "gtl4")
_MANH = re.compile(r"^(gtl\d+)([a-z]?)$")


def du_manh(ten_ma: list[str]) -> list[str]:
    """Các tin gốc (gtl1…) đã ĐỦ mảnh, theo thứ tự gặp. Cùng luật với duManh (copilot/server/viec-cskh.mjs), BÍ THƯ 19/12:
    chữ cái phải liền nhau từ "a"; có tin ảnh (đúng tên gốc) thì được đúng một chỗ trống (chỗ của ảnh). Thiếu mảnh ở cuối thì không biết."""
    goc: dict[str, dict] = {}
    for x in ten_ma:
        m = _MANH.match(str(x))
        if not m:
            continue
        g = goc.setdefault(m.group(1), {"anh": False, "chu": set()})
        if m.group(2):
            g["chu"].add(m.group(2))
        else:
            g["anh"] = True
    du = []
    for ten, g in goc.items():
        chu = g["chu"]
        thieu = (max((ord(c) - 97 for c in chu), default=-1) + 1) - len(chu)
        if (thieu == 0 or (g["anh"] and thieu == 1)) if chu else g["anh"]:
            du.append(ten)
    return du
_gt: dict[str, Any] = {"mt": -1.0, "theo_ma": {}}


def _p_gui_tin(d: Path) -> Path:
    return d.parent / "tao-ho-so" / "gui-tin.jsonl"


def tin_sales_da_gui(ma: str) -> set[str]:
    """Các phím tắt trong bộ tài liệu (/gtl1–/gtl4) mà nút Tạo hồ sơ của Sales đã gửi cho mã khoá này.
    Cùng luật với tinSalesDaGui (copilot/server/viec-cskh.mjs): chỉ lượt đã xong hoặc lỗi; mảnh tin (gtl2a…) tính cho tin gốc khi đủ mảnh (du_manh);
    lượt dừng vì lỗi thì tin cuối có thể thiếu mảnh nên không tính. Sales gửi tay bằng phím tắt thì không biết."""
    d = folder()
    if d is None:
        return set()
    p = _p_gui_tin(d)
    mt = _mtime(p)
    if mt != _gt["mt"]:
        theo: dict[str, set[str]] = {}
        if mt:
            try:
                dong = p.read_text(encoding="utf-8").split("\n")
            except OSError:
                dong = []
            for l in dong:
                try:
                    o = json.loads(l)
                except ValueError:
                    continue
                if not isinstance(o, dict) or not o.get("ma") or not isinstance(o.get("da"), list) or not (o.get("xong") or o.get("loi")):
                    continue
                ten = [str(x.get("ma") if isinstance(x, dict) else x) for x in o["da"]]
                cuoi = _MANH.match(ten[-1]) if ten else None
                goc = [g for g in du_manh(ten) if not (o.get("loi") and cuoi and g == cuoi.group(1))]  # dừng vì lỗi: tin cuối có thể thiếu mảnh
                theo.setdefault(str(o["ma"]), set()).update(goc)
        _gt.update(mt=mt, theo_ma=theo)
    return set(_gt["theo_ma"].get(ma, set()))


# ------------------------------------------------------------------ file "sống": đọc lại khi đổi
def live() -> dict:
    return _state["live"]


def live_version() -> int:
    return _state["ver"]


def refresh(db: Session, force: bool = False) -> bool:
    """Gọi mỗi lần lấy World. Trả True nếu các bảng vừa được nạp lại (cần dựng lại World)."""
    now = time.time()
    if not force and now - _state["checked"] < CHECK_EVERY:
        return False
    with _lock:
        if not force and now - _state["checked"] < CHECK_EVERY:
            return False
        _state["checked"] = now
        d = folder()
        if d is None:
            return False
        changed_live = False
        for k, name in LIVE_FILES.items():
            mt = _mtime(d / name)
            if mt and mt != _state["mtimes"].get(k):
                o = _read(d / name)
                if o is None:
                    continue
                _state["mtimes"][k] = mt
                L = _state["live"]
                if k == "xn":
                    L["xn"] = o.get("ds") or {}
                    L["meta"]["xn"] = {"luc": o.get("luc"), "n": len(L["xn"])}
                elif k == "nt":
                    L["nt"], L["nt_bo"] = o.get("ds") or {}, o.get("bo") or {}
                    L["meta"]["nt"] = {"luc": o.get("luc")}
                elif k == "tg":  # 02/12: máy tập gắn / tháo tag Bảo lưu, chế độ chỉ báo (tag_bao_luu.py đọc)
                    L["tg"] = o if isinstance(o, dict) else None
                elif k == "pd":  # phiếu đánh giá cuối khoá (máy chủ Trợ lý viết, phieu/ds.json)
                    L["pd"] = o if isinstance(o, dict) else {}
                    L["meta"]["pd"] = {"n": len(L["pd"])}
                elif k == "pm":  # 14/12: phiếu theo khung mới, web chỉ hiện các phiếu này
                    L["pm"] = o if isinstance(o, dict) else {}
                else:
                    L["tm"] = o.get("ds") or {}
                    L["meta"]["tm"] = {"luc": o.get("luc"), "dem": o.get("dem")}
                changed_live = True
        # 19/12: nhật ký tin Sales gửi lúc tạo hồ sơ (tin_sales_da_gui) đổi thì dựng lại việc Nhắc học
        mt = _mtime(_p_gui_tin(d))
        if mt != _state["mtimes"].get("gt"):
            _state["mtimes"]["gt"] = mt
            changed_live = True
        if changed_live:
            _state["ver"] += 1
        return _sync_tables(db, d)


def _sync_tables(db: Session, d: Path) -> bool:
    snap = db.get(M.DataSnapshot, "troly")
    seen = dict(snap.value) if snap else {}
    done = False
    for k, name in TABLE_FILES.items():
        mt = _mtime(d / name)
        if not mt or seen.get(k) == mt:
            continue
        o = _read(d / name)
        if not isinstance(o, dict):
            continue
        try:
            _load(db, k, o)
        except Exception:  # file đang ghi dở hoặc khác dạng: để lần sau
            log.exception("nạp %s lỗi", name)
            db.rollback()
            continue
        seen[k] = mt
        done = True
    if done:
        from .engine import bump_rev

        if snap:
            snap.value = seen
        else:
            db.add(M.DataSnapshot(key="troly", value=seen))
        bump_rev(db)
        db.commit()
    return done


def _set_snap(db: Session, key: str, value: dict) -> None:
    s = db.get(M.DataSnapshot, key)
    if s:
        s.value = value
    else:
        db.add(M.DataSnapshot(key=key, value=value))


def _load(db: Session, k: str, o: dict) -> None:
    if k == "dx":
        db.execute(delete(M.ReservationSuggestion))
        rows = [{"conversation_id": x["conv"], "page": x.get("page", "LON"), "codes": x.get("ma") or [], "messages": x.get("tin") or []}
                for x in o.get("ds", []) if x.get("conv")]
        uniq = {r["conversation_id"]: r for r in rows}
        if uniq:
            db.execute(insert(M.ReservationSuggestion), list(uniq.values()))
        _set_snap(db, "dx", {kk: o.get(kk) for kk in ("luc", "soNgay", "tuNgay", "bai")})  # bai: "page|conv" → ms lần học viên gửi bài gần nhất
    elif k == "gh":
        db.execute(delete(M.RenewalSignal))
        rows = [{"base_code": ma[:6], "day": dt.date.fromisoformat(x[0]), "kind": x[1]} for ma, ds in (o.get("ma") or {}).items() for x in ds]
        if rows:
            db.execute(insert(M.RenewalSignal), rows)
        _set_snap(db, "gh", {kk: o.get(kk) for kk in ("luc", "daQuet", "truoc", "sau")})
    elif k == "td":
        db.execute(delete(M.ProgressEvent))
        db.execute(delete(M.CurriculumItem))
        db.execute(delete(M.CurriculumLesson))
        if o.get("baiHoc"):
            db.execute(insert(M.CurriculumLesson), [{"no": kk, "name": v.get("ten", ""), "chapter": v.get("chuong"), "grade": v.get("grade")}
                                                    for kk, v in o["baiHoc"].items()])
        if o.get("muc"):
            db.execute(insert(M.CurriculumItem), [{"code": kk, "name": v.get("ten", ""), "location": v.get("vt", ""), "lesson_no": v.get("bh")}
                                                  for kk, v in o["muc"].items()])
        pe = [{"enrollment_code": ma, "first_on": dt.date.fromisoformat(a1), "last_on": dt.date.fromisoformat(b1), "days": n, "ref": r}
              for ma, ds in (o.get("ma") or {}).items() for a1, b1, n, r in ds]
        for i in range(0, len(pe), 5000):
            db.execute(insert(M.ProgressEvent), pe[i : i + 5000])
        _set_snap(db, "td", {kk: o.get(kk) for kk in ("ban", "tenBan", "chuaDuyet", "luc", "daQuet", "tong")})


# ------------------------------------------------------------------ gọi máy chủ Trợ lý
def _call(path: str, body: dict | None = None, timeout: float = 6) -> dict:
    url = get_settings().tro_ly_url.rstrip("/") + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method="POST" if body is not None else "GET",
                                 headers={"x-tro-ly": "1", "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return json.loads(e.read() or b"{}") or {"loi": f"Trợ lý trả lỗi {e.code}"}
        except ValueError:
            return {"loi": f"Trợ lý trả lỗi {e.code}"}
    except (urllib.error.URLError, TimeoutError, OSError):
        return {"loi": "Máy chủ Trợ lý không chạy."}


_health: dict[str, Any] = {"at": 0.0, "ok": False}


def phieu_file(name: str) -> Path | None:
    """File phiếu đánh giá (ảnh từng trang, PDF, HTML) trong thư mục phieu/ của Trợ lý. Chỉ nhận đúng dạng tên."""
    d = folder()
    if d is None or not PHIEU_TEN.match(name):
        return None
    p = d / "phieu" / name
    return p if p.is_file() else None


def alive() -> bool:
    if time.time() - _health["at"] > 30:
        _health.update(at=time.time(), ok=bool(_call("/api/suc-khoe", timeout=1.5).get("ok")))
    return _health["ok"]


def nhac_tay(ma: str, k: str, kq: str, ai: str, lydo: str = "") -> dict:
    """kq: da = đã nhắc (tự đánh dấu), hoan = bỏ dấu, bo = để lại hôm nay (cần lý do)."""
    body = {"ma": ma, "k": k, "kq": kq, "ai": ai[:40]}
    if lydo:
        body["lydo"] = lydo[:200]
    r = _call("/api/nhac-tay", body)
    if not r.get("loi"):
        _state["checked"] = 0.0  # đọc lại nhac-tay.json ngay lần sau
    return r


def bao_luu_doi(ma: str, viec: str, dot: list[list[str]], ai: str = "") -> bool:
    """14/12: web vừa lưu bảo lưu ⇒ báo Trợ lý xem lại tag của hội thoại đó. Trả True khi Trợ lý đã nhận.

    viec: them / sua / xoa / duyet. dot: mọi đợt ĐÃ CHỐT hiện có của mã ([ngày nghỉ, ngày học lại]). ai: người lưu.
    Chờ tối đa 3 giây (Trợ lý trả lời ngay, việc tag chạy nền bên đó). Không nhận được thì người lưu thấy dòng nhắc;
    Trợ lý chạy lại sẽ tự lấy đủ ở GET /api/tro-ly/bao-luu."""
    try:
        r = _call("/api/bao-luu-doi", {"ma": ma, "viec": viec, "dot": dot, "ai": ai[:80]}, timeout=3)
    except Exception as e:  # noqa: BLE001
        r = {"loi": type(e).__name__}
    if r.get("ok") is True:
        return True
    log.warning("báo bảo lưu sang Trợ lý không được: %s", str(r.get("loi") or "trả lời lạ")[:120])
    return False


def status() -> dict:
    d = folder()
    return {"connected": d is not None, "server": alive() if d is not None else False, "files": live()["meta"]}


# ------------------------------------------------------------------ Nhắc trả bài (nhac-tra-bai.json)
_ntb: dict[str, Any] = {"mt": 0.0, "o": None}


def nhac_tra_bai() -> dict | None:
    """Danh sách Nhắc trả bài máy chủ Trợ lý dựng sẵn (học viên đang học, lâu không tương tác). Chỉ đọc."""
    d = folder()
    if d is None:
        return None
    p = d / "nhac-tra-bai.json"
    mt = _mtime(p)
    if not mt:
        return None
    if mt != _ntb["mt"]:
        o = _read(p)
        if isinstance(o, dict):
            _ntb["mt"], _ntb["o"] = mt, o
    return _ntb["o"]
