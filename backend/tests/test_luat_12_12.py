"""Kiểm luật mới đưa sang từ bản gốc 12/12/2026 (dữ liệu giả, không đụng MySQL).

Chạy: cd backend && .venv/bin/python -m pytest
"""
import json

from app.core.config import get_settings
from app.ho_so import dong_hanh, kich_hoat, luat_goi, tag_bao_luu, tro_ly
from app.ho_so.engine import Enr
from app.ho_so.rules import activation_deadline, make_day


def hs(id_=1, base="A00001", goi="20W", rd=None, sd=None, bonus=None, sid=1):
    return Enr(id=id_, code=base, base=base, sid=sid, fb="HV giả", full_name="", gmail="gia@example.com", phone="", goi=goi, course=None,
               study_path="", reg_type="first", rd=rd, sd=sd, bonus=bonus, via="web", legacy_book="", sheet_note="", sheet_res_note="",
               sheet_name_note="", sheet_renewal=None)


# ------------------------------------------------------------------ luật gói
def test_so_ngay_moi_goi_khop_file_chung():
    p = get_settings().luat_goi_path
    goc = json.loads(p.read_text(encoding="utf-8"))
    tong = {k: g["ngay"] + g["fp"] for k, g in goc["goi"].items()}
    assert tong == {"20W": 168, "12W": 98, "8W": 56, "DH": 168, "TH": 168}  # DH, TH tạm 15/12 (thầy: "mốt sửa sau")
    for k, g in luat_goi.PACKAGES.items():
        assert g["days"] + g["bonus"] == tong[k]
        assert g["weeks"] * 7 == tong[k]
        assert g["res"] is goc["goi"][k]["bl"]
    assert luat_goi.DEFAULT_PACKAGE == goc["goi_mac_dinh"] == "20W"


def test_ngay_ket_thuc_dung_luat_goi():
    sd = make_day(2026, 1, 1)
    assert hs(goi="20W", rd=sd, sd=sd).end() == sd + 168
    assert hs(goi="12W", rd=sd, sd=sd).end() == sd + 98
    assert hs(goi="8W", rd=sd, sd=sd).end() == sd + 56
    assert hs(goi="GOI-LA", rd=sd, sd=sd).end() == sd + 168  # gói lạ ⇒ gói mặc định


# ------------------------------------------------------------------ hạn kích hoạt tính từ hết hạn khoá cũ
def test_han_kich_hoat_tu_het_han_khoa_cu():
    cu = hs(1, "A00001", rd=make_day(2026, 6, 1), sd=make_day(2026, 6, 1))  # hết hạn 16/11/2026
    moi = hs(2, "A00002", rd=make_day(2026, 10, 1))  # đăng ký khi khoá cũ chưa hết, chưa kích hoạt
    tu = kich_hoat.tu_kich_hoat(moi, [cu, moi])
    assert tu == cu.end() == make_day(2026, 11, 16)
    assert kich_hoat.han_kich_hoat(moi.rd, tu) == make_day(2027, 5, 16)
    assert kich_hoat.tu_chu(moi.rd, tu) == "ngày hết hạn khoá cũ 16/11"


def test_han_kich_hoat_nhu_cu_khi_khoa_cu_da_het():
    cu = hs(1, "A00001", rd=make_day(2026, 1, 1), sd=make_day(2026, 1, 1))  # hết 18/06/2026
    moi = hs(2, "A00002", rd=make_day(2026, 10, 1))
    assert kich_hoat.tu_kich_hoat(moi, [cu, moi]) is None
    assert kich_hoat.han_kich_hoat(moi.rd, None) == activation_deadline(moi.rd) == make_day(2027, 4, 1)
    assert kich_hoat.tu_chu(moi.rd, None) == "ngày đăng ký 01/10"


def test_da_kich_hoat_thi_khong_tinh():
    cu = hs(1, "A00001", rd=make_day(2026, 6, 1), sd=make_day(2026, 6, 1))
    moi = hs(2, "A00002", rd=make_day(2026, 10, 1), sd=make_day(2026, 12, 1))
    assert kich_hoat.tu_kich_hoat(moi, [cu, moi]) is None


# ------------------------------------------------------------------ nhắc lần 1 khi đã có khoá mới
def test_kieu_nhac_khoa_moi():
    T = make_day(2026, 12, 12)
    assert kich_hoat.kieu_khoa_moi(T - 60, T) == "A"
    assert kich_hoat.kieu_khoa_moi(T - 61, T) == "B"
    assert kich_hoat.kieu_khoa_moi(None, T) == "B"
    cu = hs(1, "A00001", rd=make_day(2026, 6, 1), sd=make_day(2026, 6, 1))
    moi = hs(2, "A00002", rd=make_day(2026, 11, 1))
    km = kich_hoat.khoa_moi_info(cu, moi, T - 10, T)
    assert km["kieu"] == "A" and km["activateFrom"] == cu.end() + 1
    assert km["activateBy"] == activation_deadline(max(moi.rd, cu.end()))
    moi.sd = make_day(2026, 12, 1)
    assert kich_hoat.khoa_moi_info(cu, moi, None, T) is None  # khoá mới đã kích hoạt ⇒ nhắc như thường


# ------------------------------------------------------------------ Đồng Hành
def test_dong_hanh_theo_nguoi_va_khoa_con_han():
    ma = dong_hanh.chuan([" a00002 ", "B99999"])
    het = hs(1, "A00001", rd=make_day(2026, 1, 1), sd=make_day(2026, 1, 1))  # hết 18/06/2026 ⇒ không phủ
    con = hs(2, "A00002", rd=make_day(2026, 10, 1), sd=make_day(2026, 10, 1))  # còn tới 2027
    chua = hs(3, "A00003", rd=make_day(2026, 12, 1))  # chưa kích hoạt ⇒ cũng hưởng
    assert [h.code for h in dong_hanh.khoa_dh([het, con, chua], ma)] == ["A00002", "A00003"]
    assert dong_hanh.khoa_dh([het], ma) == []  # người khác, không có mã trong danh sách
    assert dong_hanh.khoa_dh([con], frozenset()) == []  # chưa có danh sách ⇒ tắt


# ------------------------------------------------------------------ tag Bảo lưu (chỉ báo)
def test_tag_bao_luu(monkeypatch):
    luc = 1797089234066
    file = {"cheDo": "bao", "luc": luc, "mang": 3, "ds": {
        "A00001|bl0": {"kq": "dinh", "luc": luc, "ly": "Máy định tháo tag Bảo lưu (đợt bảo lưu đã hết)", "con": True},
        "A00002|gan@20800": {"kq": "dinhgan", "luc": luc - 1000, "ly": "Máy định gắn tag", "con": True, "lucCo": luc},
        "Z99999|bl0": {"kq": "dinh", "luc": luc, "ly": "không có hồ sơ", "con": False},
    }, "tay": [{"luc": luc - 2 * 3600e3, "ma": "A00001"}], "ganTay": [{"luc": luc - 3600e3, "ma": "A00002"}]}
    monkeypatch.setitem(tro_ly.live(), "tg", file)
    assert tag_bao_luu.gio_ngay(luc) == tag_bao_luu.gio_ngay(luc)  # cùng dạng "HH:MM ngày dd/mm"
    assert " ngày " in tag_bao_luu.gio_ngay(luc)
    assert tag_bao_luu.dong("A00001|bl0") == "Máy định tháo tag Bảo lưu (đợt bảo lưu đã hết) · chỉ báo, chưa làm · Tag vẫn còn trên Pancake"
    assert tag_bao_luu.dong("A00002|gan@20800") == ""  # ý định gắn không hiện dưới việc Hết bảo lưu
    by_code = {"A00001": hs(1, "A00001"), "A00002": hs(2, "A00002")}
    o = tag_bao_luu.hop(by_code, lambda h: {"code": h.code}, now_ms=luc)
    assert (o["gan"], o["ganKhop"], o["thao"], o["thaoKhop"]) == (1, 1, 1, 0)
    assert [r["id"] for r in o["rows"]] == ["A00002|gan@20800", "A00001|bl0"]  # định gắn trước, rồi định tháo
    assert len(o["tay"]) == 1 and o["ganTay"] == []  # gắn tay chưa quá 30 giờ thì chưa coi là lệch
    monkeypatch.setitem(tro_ly.live(), "tg", {**file, "cheDo": "that"})
    o = tag_bao_luu.hop(by_code, lambda h: {})
    assert o == {"mode": "that", "off": [], "warnings": [], "review": []}
    monkeypatch.setitem(tro_ly.live(), "tg", None)
    assert tag_bao_luu.hop(by_code, lambda h: {}) is None


def test_tag_bao_luu_lam_that(monkeypatch):
    """14/12: máy làm thật thì ô chỉ còn cảnh báo, ca cần xem và chiều nào chưa bật."""
    luc = 1797089234066
    file = {"cheDo": "that", "congTac": {"gan": True, "go": False}, "luc": luc, "canh": [{"txt": "Cảnh báo giả"}, {}],
            "xem": {"1_2": {"ma": "A00001", "luc": luc - 5, "ly": "lý do giả"}, "1_3": {"ma": "Z99999", "luc": luc, "ly": "chưa có hồ sơ"}, "1_4": {"ma": "A00001"}},
            "ds": {"A00001|bl0": {"kq": "thao", "luc": luc, "ly": "Máy đã gỡ tag Bảo lưu (đợt đã hết)"}, "A00002|bl0": {"kq": "dinh", "luc": luc, "ly": "Máy định gỡ tag", "con": True},
                   "A00003|bl0": {"kq": "loi", "luc": luc, "ly": "Máy chưa gỡ được tag, sẽ thử lại"}}}
    monkeypatch.setitem(tro_ly.live(), "tg", file)
    o = tag_bao_luu.hop({"A00001": hs(1, "A00001")}, lambda h: {"code": h.code})
    assert o["mode"] == "that" and o["off"] == ["go"] and o["warnings"] == ["Cảnh báo giả"]
    assert [(x["ma"], x["ly"], x["enrollment"]) for x in o["review"]] == [("Z99999", "chưa có hồ sơ", None), ("A00001", "lý do giả", {"code": "A00001"})]
    assert tag_bao_luu.dong("A00001|bl0") == "Máy đã gỡ tag Bảo lưu (đợt đã hết) · " + tag_bao_luu.gio_ngay(luc)
    assert "chỉ báo, chưa làm" in tag_bao_luu.dong("A00002|bl0")  # gỡ chưa bật
    monkeypatch.setitem(tro_ly.live(), "tg", {**file, "congTac": {"gan": True, "go": True}})
    assert tag_bao_luu.hop({}, lambda h: {})["off"] == [] and tag_bao_luu.dong("A00003|bl0") == "Máy chưa gỡ được tag, sẽ thử lại"


def test_cach_nhan_ra_hoc_vien_tu_gui_bai():
    assert tro_ly.CACH["hv"] == "học viên tự gửi bài"
