"""Ô tag Bảo lưu, đọc tag-bao-luu.json do máy chủ Trợ lý (server/tag-bao-luu.mjs) ghi cạnh web. Hai chế độ theo "cheDo":

"bao" (chỉ báo, theo bản gốc 02/12): máy KHÔNG đổi tag nào, người vẫn gắn, gỡ tay. Ô để so ý định của máy với thực tế.
"that" (14/12 thầy cho máy tự gắn, tự gỡ): ô chỉ hiện việc còn cần người: cảnh báo ("canh"), ca cần xem ("xem"),
và chiều nào công tắc còn tắt ("congTac") thì chiều đó vẫn làm tay. Không có gì cần người thì ô tự ẩn.
File đọc qua tro_ly.py (cùng cách với xac-nhan-nhac.json). Chưa có file thì mọi hàm trả rỗng.
Khoá trong file: "<mã khoá>|bl<thứ tự đợt>", "<mã khoá>|gan@<ngày>", "<mã khoá>|cho@<ngày>", "<mã khoá>|treo".
"""
from __future__ import annotations

import datetime as dt
import time
from typing import Any

from . import tro_ly

GIO = 3600e3


def gio_ngay(ms: float | None) -> str:
    """gioNgay bản gốc: "HH:MM ngày dd/mm" theo giờ Việt Nam."""
    if ms is None:
        return ""
    d = dt.datetime.fromtimestamp((ms + 7 * GIO) / 1000, tz=dt.timezone.utc)
    return f"{d.hour:02d}:{d.minute:02d} ngày {d.day:02d}/{d.month:02d}"


def file_tag() -> dict | None:
    return tro_ly.live().get("tg")


def thuc_te(x: dict) -> tuple[str, str]:
    """tagThucTe: (màu viên, chữ) cho cột "thực tế trên Pancake"."""
    kq, con = x.get("kq"), x.get("con")
    if kq == "dinh":
        return ("p-warn", "Tag vẫn còn trên Pancake") if con else ("p-ok", "CSKH đã tháo tay" + (" " + gio_ngay(x["lucHet"]) if x.get("lucHet") else "") + " · khớp")
    if kq == "giu":
        return ("p-ok", "Tag vẫn còn · khớp") if con else ("p-warn", "Tag đã bị tháo")
    if kq == "dinhgan":
        if con:
            return ("p-ok", "GV đã gắn tay" + (" " + gio_ngay(x["lucCo"]) if x.get("lucCo") else "") + " · khớp")
        return ("p-mute", "Hết đợt, chưa ai gắn") if x.get("het") else ("p-warn", "Chưa có tag trên Pancake")
    if kq == "thao":
        return ("p-ok", "Máy đã gỡ " + gio_ngay(x.get("luc")))
    if kq == "gan":
        return ("p-ok", "Máy đã gắn " + gio_ngay(x.get("luc")))
    return ("p-mute", "")


def dong(tid: str) -> str:
    """tagDong: dòng dưới việc Hết bảo lưu (tid = "<mã khoá>|bl<i>"). Rỗng nếu máy không có ý kiến."""
    o = file_tag()
    g = ((o or {}).get("ds") or {}).get(tid)
    if not g or g.get("kq") not in ("dinh", "giu", "thao", "loi"):
        return ""
    t = gio_ngay(g.get("luc")) if g["kq"] == "thao" else thuc_te(g)[1]  # câu "Máy đã gỡ tag" nằm sẵn trong lý do
    return (g.get("ly") or "") + (" · chỉ báo, chưa làm" if g["kq"] != "thao" and "go" in chua_bat(o) else "") + (" · " + t if t else "")


def chua_bat(o: dict) -> list[str]:
    """Chiều nào máy còn chỉ báo: "gan", "go". File cũ không có congTac thì theo cheDo."""
    ct = o.get("congTac")
    if not isinstance(ct, dict):
        ct = {} if o.get("cheDo") == "bao" else {"gan": True, "go": True}
    return [k for k in ("gan", "go") if not ct.get(k)]


def hop_that(o: dict, by_code: dict[str, Any], summary) -> dict:
    """Máy đang đổi tag thật: chỉ đưa ra việc cần người."""
    xem = sorted((x for x in (o.get("xem") or {}).values() if isinstance(x, dict) and x.get("ly")), key=lambda x: -(x.get("luc") or 0))
    ra = []
    for x in xem:
        h = by_code.get(str(x.get("ma") or ""))
        ra.append({"ma": str(x.get("ma") or ""), "ly": x["ly"], "luc": gio_ngay(x.get("luc")), "enrollment": summary(h) if h else None})
    return {"mode": "that", "off": chua_bat(o), "warnings": [str(c["txt"]) for c in o.get("canh") or [] if isinstance(c, dict) and c.get("txt")], "review": ra}


def thao_luc(tid: str) -> str | None:
    """veBLHv: "Máy tháo tag Bảo lưu <giờ>" dưới đợt bảo lưu máy đã tháo tag thật."""
    g = ((file_tag() or {}).get("ds") or {}).get(tid)
    return gio_ngay(g.get("luc")) if g and g.get("kq") == "thao" else None


def hop(by_code: dict[str, Any], summary, now_ms: float | None = None) -> dict | None:
    """hopTag: dữ liệu ô "Máy tập gắn, tháo tag Bảo lưu". Chế độ thật thì theo hop_that."""
    o = file_tag()
    if o and o.get("cheDo") == "that":
        return hop_that(o, by_code, summary)
    if not o or o.get("cheDo") != "bao":
        return None
    now = now_ms if now_ms is not None else time.time() * 1000

    def co(id_: str):
        return by_code.get(str(id_).split("|")[0])

    tat = [(k, x, co(k)) for k, x in (o.get("ds") or {}).items() if isinstance(x, dict)]
    tat = sorted((r for r in tat if r[2] is not None), key=lambda r: -(r[1].get("luc") or 0))
    thao = [r for r in tat if r[1].get("kq") == "dinh"]
    giu = [r for r in tat if r[1].get("kq") == "giu"]
    gan = [r for r in tat if r[1].get("kq") == "dinhgan"]

    def le(ds: list, cho: float) -> list:
        rs = [(t, co(t.get("ma", ""))) for t in ds or [] if isinstance(t, dict) and not t.get("khop") and now - (t.get("luc") or 0) > cho]
        return sorted((r for r in rs if r[1] is not None), key=lambda r: -(r[0].get("luc") or 0))

    tay = le(o.get("tay"), GIO)
    # người gắn tag mà hồ sơ chưa có bảo lưu: hồ sơ cập nhật từ sheet mỗi sáng, nên chờ quá 30 giờ mới coi là lệch
    gan_tay = le(o.get("ganTay"), 30 * GIO)

    def khop(a: list) -> int:
        return sum(1 for _, x, _ in a if (x.get("con") if x.get("kq") == "dinhgan" else not x.get("con")))

    def row(r) -> dict:
        k, x, h = r
        c, t = thuc_te(x)
        return {"id": k, "ly": x.get("ly") or "", "luc": gio_ngay(x.get("luc")), "tone": c, "real": t, "enrollment": summary(h)}

    return {
        "mode": "bao", "read": gio_ngay(o.get("luc")), "mang": o.get("mang"),
        "gan": len(gan), "ganKhop": khop(gan), "thao": len(thao), "thaoKhop": khop(thao),
        "rows": [row(r) for r in gan + thao + giu],
        "tay": [{"luc": gio_ngay(t.get("luc")), "enrollment": summary(h)} for t, h in tay],
        "ganTay": [{"luc": gio_ngay(t.get("luc")), "enrollment": summary(h)} for t, h in gan_tay],
    }
