"""14/12: khung Giám đốc. Sheet giả dựng ngay trong bài kiểm, mọi tên và số tiền đều là giả; SQLite trong bộ nhớ (không đụng MySQL).

Chạy: .venv/bin/python -m pytest tests/test_giam_doc.py"""
import datetime as dt
import json
import os
import zipfile
from types import SimpleNamespace
from xml.sax.saxutils import escape

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models_all  # noqa: F401
from app.core import models as CM
from app.core.db import Base, get_db
from app.core.security import token_hash
from app.giam_doc import api, gop, hoc_vien, so_lieu
from app.giam_doc.nguon_sheet import Don, LoiDoc, doc, giao_vien, tai_khoan
from app.ho_so import models as M
from app.ho_so import nap_sheet, tro_ly
from app.ho_so.engine import World
from app.ho_so.rules import d2n
from app.main import app as ung_dung

D = dt.date
TAI = dt.datetime(2026, 12, 14, 7, 0)  # sheet tải sáng 14/12 ⇒ số tính tới 13/12
T = d2n(TAI.date())
TR = 1_000_000


# ------------------------------------------------------------------ sheet giả
def xlsx(p, tabs: dict[str, list[list]]):
    """File xlsx nhỏ nhất đọc được: chữ ở bảng dùng chung, ngày là số như Excel lưu."""
    chung: list[str] = []

    def o(v, r, c):
        ref = f"{chr(65 + c) if c < 26 else 'A' + chr(65 + c - 26)}{r}"
        if v is None:
            return ""
        if isinstance(v, D):
            v = (v - D(1899, 12, 30)).days
        if isinstance(v, (int, float)):
            return f'<c r="{ref}"><v>{v}</v></c>'
        chung.append(v)
        return f'<c r="{ref}" t="s"><v>{len(chung) - 1}</v></c>'

    ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    rr = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    with zipfile.ZipFile(p, "w") as z:
        for i, ds in enumerate(tabs.values(), 1):
            z.writestr(f"xl/worksheets/sheet{i}.xml", f"<worksheet {ns}><sheetData>" + "".join(
                f'<row r="{r}">' + "".join(o(v, r, c) for c, v in enumerate(d)) + "</row>" for r, d in enumerate(ds, 1)) + "</sheetData></worksheet>")
        z.writestr("xl/workbook.xml", f'<workbook {ns} xmlns:r="{rr}"><sheets>' + "".join(
            f'<sheet name="{escape(t)}" sheetId="{i}" r:id="rId{i}"/>' for i, t in enumerate(tabs, 1)) + "</sheets></workbook>")
        z.writestr("xl/_rels/workbook.xml.rels", "<Relationships>" + "".join(
            f'<Relationship Id="rId{i}" Target="worksheets/sheet{i}.xml"/>' for i in range(1, len(tabs) + 1)) + "</Relationships>")
        z.writestr("xl/sharedStrings.xml", f"<sst {ns}>" + "".join(f"<si><t>{escape(x)}</t></si>" for x in chung) + "</sst>")


O1 = ["Ngày", "Người chốt", "Tình trạng ", "Tên", "Phân loại", "SĐT", "Địa chỉ", "Địa chỉ GMAIL\nVui lòng ghi đúng", "Ghi Chú", "Thời lượng", "Khoá học", "Combo sách",
      "Tiền sách", "Thành tiền", "Phân loại giao dịch", "Ngân hàng nhận", "Ngày", "Tình trạng giao dịch", "Cập nhật BU", None, "Nguồn", "Giới tính", "Khu vực"]
V1 = ["Ngày", "Người chốt", "Tình trạng", "Tên", "Phân loại", "SĐT", "Địa chỉ", "Giáo viên hướng dẫn", "Ghi Chú", "Số buổi", "Trình độ", "Đơn giá", "Combo sách", "Tiền sách",
      "Chiết khấu", "Thành tiền", "Phân loại giao dịch", "Ngân hàng nhận", "Ngày", "Tình trạng giao dịch", None, "Nguồn", "Giới tính", "Khu vực"]
S1 = ["Ngày", "Người chốt", "Tình trạng", "Tên", "XÓA", "SĐT", "Địa chỉ", "Sản phẩm", "Giá sách", "SL", "Phí ship", "Thành tiền", "Phân loại giao dịch", "Ngân hàng nhận"]


def online(ngay, tien, loai="Khách mới", sdt="0900000001", gm="gia1@example.com", giao="Đã giao", kenh="Page lớn", kv="Miền Nam", tk="ACB KIM LAN MUSIC", ai="Sales Một"):
    return [ngay, ai, giao, "KHÁCH GIẢ", loai, sdt, "ĐỊA CHỈ GIẢ", gm, "", "20 tuần", "", "", 0, tien, "", tk, None, "", "", None, kenh, "Nữ", kv]


def sheet(p, them=()):
    cu = [c for i, c in enumerate(O1) if i != 18]  # quý cũ thiếu một cột ⇒ các cột sau lệch
    dong_cu = [c for i, c in enumerate(online(D(2025, 12, 5), 2 * TR, sdt="0900000009", gm="gia9@example.com", kenh="Zalo")) if i != 18]
    xlsx(p, {
        "ONLINE quý 42025": [[], cu, dong_cu],
        "ONLINE quý 42026": [
            ["dòng cộng", 999 * TR], O1,
            online(D(2026, 11, 10), 3 * TR),
            online(D(2026, 12, 1), "2.000.000đ", sdt="0900000002", gm="gia2@example.com", giao="Nợ sách", ai=" Sales Một  "),
            online(None, 1 * TR, loai="Khách quay lại", kv="Không", giao=None, tk="ACB Kim Lân Music"),  # không ghi ngày ⇒ theo dòng trên
            online(D(2026, 12, 13), 4 * TR, sdt="0900000003", gm="gia3@example.com", tk="VIB NGUYEN VAN GIA"),
            online(D(2026, 12, 14), 7 * TR, sdt="0900000004"),  # ngày tải sheet: còn dở, chưa tính
            [None, None, None, "ghi chú lẻ", "", None],
            *them],
        "VIDEO CALL quý 42026": [[], V1, [D(2026, 12, 2), "Sales Hai", "Không GH", "KHÁCH GIẢ", "Khách mới", "-", "", "cô Giả Một (bé KHÁCH GIẢ)", "", 12, "", 0, "", 0, 0, 5 * TR, "", "Cash", None, "", None, "Page nhỏ", "Nam", "Miền Bắc"]],
        "SÁCH": [[], S1, [D(2026, 12, 3), "Sales Một", "Đã giao", "KHÁCH GIẢ", "", "0900000005", "", "Sách giả", 100_000, 2, 0, 200_000, "", "MPOS"]],
        "Nháp": [["không đọc"]],
    })
    os.utime(p, (TAI.timestamp(),) * 2)
    return p


@pytest.fixture()
def so(tmp_path):
    return gop.gop(doc(sheet(tmp_path / "s.xlsx")), TAI)


# ------------------------------------------------------------------ đọc sheet
def test_doc_do_cot_theo_ten_va_lay_ngay_dong_tren(tmp_path):
    ds = doc(sheet(tmp_path / "s.xlsx"))
    assert len(ds) == 8
    cu = next(d for d in ds if d.ngay.year == 2025)
    assert (cu.kenh, cu.khu_vuc, cu.tien) == ("Zalo", "Miền Nam", 2 * TR)  # tab cũ lệch cột vẫn đúng
    lai = next(d for d in ds if d.loai == "lai")
    assert lai.ngay == D(2026, 12, 1) and lai.khu_vuc == "Chưa ghi" and lai.giao == "Chưa ghi"
    assert {d.tk for d in ds if "Kim" in d.tk} == {"ACB Kim Lan Music"}
    assert next(d for d in ds if d.tien == 2 * TR and d.ngay.year == 2026).ai == "Sales Một"


def test_tab_thieu_cot_thi_bao_loi_khong_doan(tmp_path):
    p = tmp_path / "s.xlsx"
    xlsx(p, {"ONLINE quý 42026": [[], [x if x != "Thành tiền" else "Tiền" for x in O1], online(D(2026, 12, 1), TR)]})
    with pytest.raises(LoiDoc, match="thành tiền"):
        doc(p)


def test_chuan_hoa_ten():
    assert giao_vien("cô Giả Một (bé Tên Trẻ) cô Giả Hai (2 bé)") == "Nhiều giáo viên"
    assert giao_vien("Đợi xếp GV") == "Chưa xếp" and giao_vien("Cô Giả Một ") == "cô Giả Một"
    assert tai_khoan("Kiều hối") == "Kiều hối" and tai_khoan(None) == "Chưa ghi"
    assert [so_lieu.loai_tk(tai_khoan(x)) for x in ("ACB KIM LÂN MUSIC", "VIB Nguyen Van Gia", "MPOS", "ACB - Đối soát", "Chưa ghi")] == ["congTy", "caNhan", "khac", "khac", "khac"]


# ------------------------------------------------------------------ file gộp
def test_file_gop_khong_co_thong_tin_khach(so):
    t = json.dumps(so, ensure_ascii=False)
    for x in ("KHÁCH GIẢ", "ĐỊA CHỈ GIẢ", "example.com", "0900000", "900000001"):
        assert x not in t
    assert so["chuaNhan"] == [{"ngay": "2026-12-01", "mang": "O", "goi": "20 tuần", "ai": "Sales Một", "giao": "Nợ sách", "tab": "ONLINE quý 42026", "dong": 4}]


def test_ngay_tai_sheet_chua_tinh_va_so_cung_so_ngay(so):
    assert so["toi"] == "2026-12-13" and so["don"] == 7
    x = so_lieu.toan_canh(so)["thang"]
    assert x["nay"]["tong"] == [5, 12 * TR + 200_000] and x["nay"]["den"] == "2026-12-13"
    assert (x["truoc"]["tu"], x["truoc"]["den"], x["truoc"]["tong"]) == ("2026-11-01", "2026-11-13", [1, 3 * TR])
    assert (x["namTruoc"]["den"], x["namTruoc"]["tong"]) == ("2025-12-13", [1, 2 * TR])
    assert x["nay"]["loai"] == {"moi": [3, 11 * TR], "lai": [1, TR]} and x["nay"]["mang"]["S"] == [1, 200_000]


def test_ky_da_tron_thi_so_tron_ky(so):
    x = so_lieu.so_sanh(so, "thang", D(2026, 11, 1))
    assert x["tron"] and x["nay"]["den"] == "2026-11-30" and x["truoc"]["den"] == "2026-10-31"


def test_cung_ngay_thang_truoc_khi_thang_ngan_hon():
    assert gop.cong_thang(D(2026, 3, 31), -1) == D(2026, 2, 28) and gop.cong_thang(D(2025, 12, 31), 2) == D(2026, 2, 28)


def test_moi_cach_chia_cong_lai_bang_tong(so):
    d = so_lieu.doanh_thu(so, "nam", None)
    n = d["soSanh"]["nay"]
    online, video, sach = (n["mang"][k][1] for k in "OVS")
    tong = lambda k: sum(x["nay"][1] for x in d["chia"][k])  # noqa: E731
    assert tong("ai") == tong("tk") == online + video + sach and tong("kenh") == tong("khuVuc") == online + video
    assert tong("goi") == online and tong("buoi") == tong("gv") == video
    assert [x["ten"] for x in d["chia"]["khuVuc"]][-1] == "Chưa ghi"


def test_black_friday_so_cung_so_ngay(so):
    b = so_lieu.black_friday(so)
    assert b is None or b["nay"]["nam"] == 2026  # sheet giả không có 11/2025 ⇒ không so được
    ds = [Don(D(y, 11, 22) + dt.timedelta(i), "O", "moi", TR * (y - 2024), "A", "Đã giao", "20 tuần", "Zalo", "Miền Nam", "", "Cash", "t", 1) for y in (2025, 2026) for i in range(30)]
    o = gop.gop(ds, dt.datetime(2026, 12, 6, 7))  # số tới 05/12: đợt 11 ngày + 3 ngày sau
    b = so_lieu.black_friday(o)
    assert (b["soNgayDot"], b["coNgay"]) == (11, 14)
    assert b["nay"]["dot"] == [11, 22 * TR] and b["nay"]["sau"] == [3, 6 * TR] and b["namTruoc"]["sau"] == [3, 3 * TR]


def test_nhom_khach_noi_bang_sdt_hoac_gmail_va_bao_chua_du():
    def d(ngay, loai, *khach, tien=TR):
        return Don(ngay, "O", loai, tien, "A", "Đã giao", "20 tuần", "Zalo", "Miền Nam", "", "Cash", "t", 1, khach)
    ds = [d(D(2026, 1, 5), "moi", "900000001", "a@example.com"), d(D(2026, 6, 1), "lai", "a@example.com", tien=2 * TR),  # đổi SĐT, cùng Gmail
          d(D(2026, 1, 9), "moi", "900000002"), d(D(2026, 9, 20), "lai", "900000002"),  # quá 7 tháng ⇒ không tính
          d(D(2026, 8, 1), "moi", "900000003"), d(D(2026, 12, 1), "moi", "900000004")]
    x = {q["quy"]: q for q in gop.gop(ds, TAI)["nhomKhach"]}
    assert x["2026-Q1"] == {"quy": "2026-Q1", "khach": 2, "quayLai": 1, "tien": 4 * TR, "du": True}
    assert x["2026-Q3"]["du"] is False


def test_chi_gop_khi_sheet_doi_va_hong_thi_giu_so_cu(tmp_path):
    p, ra = sheet(tmp_path / "s.xlsx"), tmp_path / "giam-doc"
    assert "7 đơn" in gop.cap_nhat(p, ra, TAI + dt.timedelta(hours=1))
    assert gop.cap_nhat(p, ra, TAI + dt.timedelta(hours=2)) is None
    cu = (ra / gop.TEN_RA).read_text()
    p.write_bytes(b"hong")
    assert "hỏng" in gop.cap_nhat(p, ra, dt.datetime.now() + dt.timedelta(hours=1))
    assert (ra / gop.TEN_RA).read_text() == cu
    so_lieu._nho.update(mt=None, o=None)
    tt = so_lieu.tinh_trang(ra, so_lieu.nap(ra))
    assert tt["toi"] == "2026-12-13" and "hỏng" in tt["loi"]
    assert gop.cap_nhat(p, ra, dt.datetime.now() + dt.timedelta(hours=2)) is None  # bản hỏng không thử lại


def test_sheet_mat_don_thi_giu_so_cu(tmp_path):
    ra = tmp_path / "giam-doc"
    gop.cap_nhat(sheet(tmp_path / "s.xlsx", them=[online(D(2026, 12, 10), TR, sdt=f"09111111{i:02}") for i in range(40)]), ra, TAI + dt.timedelta(hours=1))
    it = sheet(tmp_path / "s.xlsx")
    os.utime(it, (TAI.timestamp() + 60,) * 2)
    assert "giữ số cũ" in gop.cap_nhat(it, ra, TAI + dt.timedelta(hours=2))
    assert json.loads((ra / gop.TEN_RA).read_text())["don"] == 47


# ------------------------------------------------------------------ ai vào được
NGUOI = [("NS01", "gv", "gv"), ("NS12", "ql", "ql"), ("NS13", "ql", "ql"), ("NS14", "cskh", None), ("NS16", "sales", None), ("NS18", None, "ql")]


@pytest.fixture()
def may(tmp_path, monkeypatch):
    eng = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    Base.metadata.create_all(eng)
    tao = sessionmaker(bind=eng, autoflush=False, expire_on_commit=False)
    with tao() as db:
        for ma, vai, ca in NGUOI:
            db.add(CM.Staff(id=ma, name="Người giả " + ma, role=vai, shift_role=ca, login_code_hash="x" + ma))
            db.add(CM.AuthSession(token_hash=token_hash("phien-" + ma), staff_id=ma, expires_at=dt.datetime.now() + dt.timedelta(hours=1)))
        hv = lambda ma, gm, sd, rd=None: [ma, "HV giả " + ma, gm, "20W", "NLCB GRADE 1", "Đăng ký", rd or sd, sd, None, [], [], None, None, None, "", "", 10, None, "", "", "", ""]  # noqa: E731
        nap_sheet.nap_moi(db, {"ngay": T, "maMax": 99, "gop": [], "pk": {}, "hv": [
            hv("A00001", "hai@example.com", T - 158),  # gói 20W = 168 ngày ⇒ còn 10 ngày
            hv("A00002", "ba@example.com", T - 300)]}, None, "gia.html", TAI)  # đã hết hạn
        for i, (gm, loai) in enumerate([("hai@example.com", "Khách quay lại"), ("ba@example.com", "Khách quay lại"), ("ba@example.com", "Khách mới"), ("la@example.com", "Khách quay lại")]):
            db.add(M.SalesOrder(sheet_ref=f"gia{i}", closed_on=D(2026, 12, 2), seller="Sales Một", customer_type=loai, gmail=gm, package_label="20 tuần"))
        for ai, viec in [("Người giả NS12 · NS12", "bulk"), ("Người giả NS12 · NS12", "bulk"), ("Người giả NS01 · NS01", "extra"), ("Người giả NS13 · NS13", "delete"), ("máy", "delete")]:
            db.add(CM.AuditLog(at=dt.datetime(2026, 12, 13, 9), day=D(2026, 12, 13), actor=ai, action=viec, detail="việc giả", enrollment_code="A00001"))
        db.commit()
    ra = tmp_path / "giam-doc"
    gop.cap_nhat(sheet(tmp_path / "s.xlsx"), ra, TAI + dt.timedelta(hours=1))
    so_lieu._nho.update(mt=None, o=None)
    monkeypatch.setattr(api, "get_settings", lambda: SimpleNamespace(giam_doc_ma={"NS12", "NS01", "NS18"}, giam_doc_path=ra))
    monkeypatch.setattr(api, "real_today", lambda: T)
    monkeypatch.setattr(tro_ly, "nhac_tra_bai", lambda: None)

    def db_gia():
        with tao() as db:
            yield db

    ung_dung.dependency_overrides[get_db] = db_gia
    ung_dung.dependency_overrides[api.world] = lambda: World(tao(), 1)
    yield TestClient(ung_dung)  # không vào "with": không chạy phần khởi động (MySQL)
    ung_dung.dependency_overrides.clear()


def goi(may, duong, ma=None):
    return may.get("/api/giam-doc" + duong, headers={"authorization": f"Bearer phien-{ma}"} if ma else {})


KIN = ["/toan-canh", "/doanh-thu", "/doanh-thu?ky=nam", "/hoc-vien", "/kiem-soat", *(f"/danh-sach/{k}" for k in hoc_vien.MUC)]


# NS13: Quản lý khác. NS01, NS18: có tên trong danh sách nhưng không có vai Quản lý ở Hồ sơ ⇒ vẫn chặn
@pytest.mark.parametrize("ma", ["NS01", "NS13", "NS14", "NS16", "NS18"])
@pytest.mark.parametrize("duong", KIN)
def test_vai_khac_va_quan_ly_khac_deu_403(may, duong, ma):
    r = goi(may, duong, ma)
    assert r.status_code == 403 and set(r.json()) == {"detail"}


@pytest.mark.parametrize("duong", KIN)
def test_giam_doc_vao_duoc_chua_dang_nhap_thi_401(may, duong):
    assert goi(may, duong, "NS12").status_code == 200 and goi(may, duong).status_code == 401


def test_moi_duong_giam_doc_deu_co_khoa(may):
    """Thêm đường mới mà quên khoá thì bài này đỏ."""
    duong = [r for r in (*api.router.routes, *api.kin.routes)]
    assert {r.path for r in duong if api.require_giam_doc not in [d.call for d in r.dependant.dependencies]} == {"/api/giam-doc/toi"}


def test_co_nut_chi_cho_giam_doc(may):
    assert {m: goi(may, "/toi", m).json()["giamDoc"] for m, *_ in NGUOI} == {"NS01": False, "NS12": True, "NS13": False, "NS14": False, "NS16": False, "NS18": False}


def test_mac_dinh_khong_ai_la_giam_doc():
    from app.core.config import Settings
    assert Settings(_env_file=None).giam_doc_ma == set()
    assert Settings(_env_file=None, tro_ly_dir="/x/data-private/ho-so-hoc-vien").giam_doc_path.as_posix() == "/x/data-private/giam-doc"


# ------------------------------------------------------------------ số học viên
def test_toan_canh_va_can_de_mat(may):
    r = goi(may, "/toan-canh", "NS12").json()
    assert r["hocVien"]["dangHoc"] == 1 and r["hocVien"]["sapHet"] == {"ngay": 30, "tong": 1, "giaHan": 1}  # đã trả tiền gia hạn
    assert [(x["ma"], x["n"]) for x in r["deMat"]] == [("chuaHoSo", 2)]
    d = goi(may, "/danh-sach/chuaHoSo", "NS12").json()
    assert [x["o"][1] for x in d["dong"]] == ["A00002", "A00001"] and [x["do"] for x in d["dong"]] == [True, False]  # khoá cũ đã hết đứng trước


def test_hoc_vien_va_kiem_soat(may):
    r = goi(may, "/hoc-vien", "NS12").json()
    assert len(r["lich"]) == 12 and sum(x["tong"] for x in r["lich"]) == 1 and r["lich"][1]["giaHan"] == 1
    k = goi(may, "/kiem-soat", "NS12").json()
    q = k["quanLy"]
    assert q["tong"] == 3 and {(x["viec"], x["ai"], x["n"]) for x in q["moiNhat"]} == {
        ("Cộng ngày hàng loạt", "Người giả NS12", 2), ("Duyệt xoá hồ sơ", "Người giả NS13", 1), ("Duyệt xoá hồ sơ", "máy", 1)}
    assert k["dayDu"][0] == {"thang": "12/2026", "don": 5, "khuVuc": 1, "nguon": 0, "giao": 1}


def test_chua_co_file_so_thi_van_mo_duoc(may, monkeypatch, tmp_path):
    monkeypatch.setattr(api, "get_settings", lambda: SimpleNamespace(giam_doc_ma={"NS12"}, giam_doc_path=tmp_path / "khong-co"))
    r = goi(may, "/toan-canh", "NS12").json()
    assert r["doanhThu"] is None and r["so"]["toi"] is None and r["hocVien"]["dangHoc"] == 1
    assert all(goi(may, d, "NS12").status_code == 200 for d in KIN)


