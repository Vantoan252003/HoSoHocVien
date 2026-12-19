"""Kiểm thử module quản lý nhập Excel sổ cái audit KQ WU hàng ngày (/api/ca/so-cai/*).
Dùng dữ liệu giả lập hoàn toàn trong SQLite bộ nhớ, không đụng DB thật."""
from __future__ import annotations

import base64
import datetime as dt
import io
import zipfile
from xml.sax.saxutils import escape as xml_esc

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core import models as CM
from app.core.db import Base, get_db
from app.core.deps import Me, current_staff
from app.dang_ky_ca import models as M
from app.dang_ky_ca.so_cai import EXCEL_EPOCH, parse_so_cai_xlsx
from app.main import app


def _col_letter(idx: int) -> str:
    s = ""
    n = idx + 1
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def _make_xlsx(sheet_name: str, rows: list[list[object]]) -> bytes:
    """Tạo file .xlsx hợp lệ thuần chuẩn XML (hỗ trợ cả số, Excel serial date, chuỗi inlineStr)."""
    row_xml = []
    for ri, row in enumerate(rows, start=1):
        cells = []
        for ci, val in enumerate(row):
            if val is None or val == "":
                continue
            ref = f"{_col_letter(ci)}{ri}"
            if isinstance(val, (int, float)):
                cells.append(f'<c r="{ref}"><v>{val}</v></c>')
            else:
                cells.append(f'<c r="{ref}" t="inlineStr"><is><t>{xml_esc(str(val))}</t></is></c>')
        row_xml.append(f'<row r="{ri}">{"".join(cells)}</row>')
    sheet_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<sheetData>{"".join(row_xml)}</sheetData></worksheet>'
    )
    wb_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        f'<sheets><sheet name="{xml_esc(sheet_name)}" sheetId="1" r:id="rId1"/></sheets></workbook>'
    )
    rels_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
        'Target="worksheets/sheet1.xml"/></Relationships>'
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("xl/workbook.xml", wb_xml)
        z.writestr("xl/_rels/workbook.xml.rels", rels_xml)
        z.writestr("xl/worksheets/sheet1.xml", sheet_xml)
    return buf.getvalue()


def _b64(raw: bytes) -> str:
    return base64.b64encode(raw).decode("ascii")


def _setup_client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    with Session() as db:
        db.add_all(
            [
                CM.Staff(id="QL1", name="Quản Lý Giả", short_name="QL", role="ql", shift_role="ql", active=True, sort=1, login_code_hash="x"),
                CM.Staff(id="GV1", name="GV An", short_name="An", role="gv", shift_role="gv", active=True, sort=2, login_code_hash="x"),
                CM.Staff(id="GV2", name="Minh Thư", short_name="Thư", role="gv", shift_role="gv", active=True, sort=3, login_code_hash="x"),
            ]
        )
        db.commit()

    active_user = {"me": Me(id="QL1", name="Quản Lý Giả", role="ql", ca_role="ql")}

    def override_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[current_staff] = lambda: active_user["me"]
    return TestClient(app), Session, active_user


def test_parse_so_cai_xlsx_chuoi_va_serial_date():
    serial_17_12 = (dt.date(2026, 12, 17) - EXCEL_EPOCH).days
    raw = _make_xlsx(
        "SO_CAI_CHI_TIET",
        [
            ["STT", "Ngày", "Giáo viên", "Ca", "Học viên", "Loại việc", "WU", "Kết quả", "Lời GV", "Ghi chú"],
            [1, "16/12/2026", "GV An", "Sáng", "HV Giả 1", "Sửa bài", 1.5, "Đạt", "Lời tốt", "GIỜ_GV=09:15; Rõ ràng"],
            [2, serial_17_12, "Thư Nguyễn", "Tối", "HV Giả 2", "Check trình độ", 1.0, "Đạt", "Lời 2", "GIỜ_GV=20:05; [NHAC, THIEU_HEN] Đạt kèm nhắc: Nhớ hẹn lịch"],
            [3, serial_17_12, "GV Lạ", "Chiều", "HV Giả 3", "Sửa bài", 1.5, "Không đạt", "Lời 3", "GIỜ_GV=15:00; [K3] Chưa chỉ chỗ sai"],
        ],
    )
    res = parse_so_cai_xlsx(raw, "SO_CAI_FINAL_WU_17_12.xlsx", {"gv an": "GV An", "minh thu": "Minh Thư"})
    assert res["soViec"] == 3
    assert res["tenLa"] == ["GV Lạ"]
    assert "GV An" in res["gv"]
    assert "Minh Thư" in res["gv"]
    # Minh Thư: đạt kèm nhắc -> st = 2, mã còn THIEU_HEN (đã bỏ NHAC)
    row_thu = res["gv"]["Minh Thư"][0]
    assert row_thu[4] == 2
    assert row_thu[8] == ["THIEU_HEN"]
    assert row_thu[3] == 1.0
    # GV Lạ: không đạt -> st = 0, WU ép về 0
    row_la = res["gv"]["GV Lạ"][0]
    assert row_la[4] == 0
    assert row_la[3] == 0.0
    assert row_la[8] == ["K3"]


def test_parse_tab_chi_tiet_13_cot_xuat_tu_web():
    raw = _make_xlsx(
        "Chi tiết",
        [
            ["STT", "Ngày", "Thứ", "Giáo viên", "Ca", "Giờ", "Học viên", "Loại việc", "WU", "Kết quả", "Mã lỗi", "Ghi chú người chấm", "Lời GV"],
            [1, "17/12/2026", "T5", "GV An", "Tối", "19:30", "HV Giả 4", "Sửa bài", 2.0, "Đạt", "", "Sửa chi tiết", "Lời mẫu"],
        ],
    )
    res = parse_so_cai_xlsx(raw, "So_cai_export.xlsx", {"gv an": "GV An"})
    assert res["soViec"] == 1
    assert res["gv"]["GV An"][0][6] == "19:30"
    assert res["gv"]["GV An"][0][3] == 2.0


def test_api_xem_truoc_nhap_gop_thay_xoa_va_phan_quyen():
    client, Session, active_user = _setup_client()
    try:
        f16 = _make_xlsx(
            "SO_CAI_CHI_TIET",
            [
                ["STT", "Ngày", "Giáo viên", "Ca", "Học viên", "Loại việc", "WU", "Kết quả", "Lời GV", "Ghi chú"],
                [1, "16/12/2026", "GV An", "Sáng", "HV A", "Sửa bài", 1.5, "Đạt", "", "GIỜ_GV=09:00; Tốt"],
                [2, "16/12/2026", "Minh Thư", "Tối", "HV B", "Bảo lưu", 0.5, "Đạt", "", "GIỜ_GV=20:00; OK"],
            ],
        )
        f17 = _make_xlsx(
            "SO_CAI_CHI_TIET",
            [
                ["STT", "Ngày", "Giáo viên", "Ca", "Học viên", "Loại việc", "WU", "Kết quả", "Lời GV", "Ghi chú"],
                [1, "17/12/2026", "GV An", "Chiều", "HV C", "Sửa bài", 2.0, "Đạt", "", "GIỜ_GV=14:00; Rõ"],
            ],
        )

        # 1) GV bị chặn 403
        active_user["me"] = Me(id="GV1", name="GV An", role="gv", ca_role="gv")
        r_forbid = client.post("/api/ca/so-cai/xem-truoc", json={"files": [{"name": "a.xlsx", "content_b64": _b64(f16)}]})
        assert r_forbid.status_code == 403

        # 2) Quản lý xem trước ngày 16/12 -> chưa ghi DB
        active_user["me"] = Me(id="QL1", name="Quản Lý Giả", role="ql", ca_role="ql")
        r_prev = client.post("/api/ca/so-cai/xem-truoc", json={"files": [{"name": "SO_CAI_FINAL_WU_16_12.xlsx", "content_b64": _b64(f16)}]})
        assert r_prev.status_code == 200
        j_prev = r_prev.json()
        assert j_prev["soViec"] == 2
        assert j_prev["tongWu"] == 2.0
        assert j_prev["ngayMoi"] == ["16/12"]
        assert j_prev["ngayGhiDe"] == []

        with Session() as db:
            assert db.get(M.CaNguon, "so-cai") is None

        # 3) Nhập ngày 16/12
        r_in1 = client.post("/api/ca/so-cai/nhap", json={"files": [{"name": "SO_CAI_FINAL_WU_16_12.xlsx", "content_b64": _b64(f16)}], "cheDo": "gop"})
        assert r_in1.status_code == 200
        assert r_in1.json()["ngayTu"] == "16/12/2026"

        # 4) Nhập gộp ngày 17/12 -> phải giữ nguyên ngày 16/12 và cộng thêm 17/12
        r_in2 = client.post("/api/ca/so-cai/nhap", json={"files": [{"name": "SO_CAI_FINAL_WU_17_12.xlsx", "content_b64": _b64(f17)}], "cheDo": "gop"})
        assert r_in2.status_code == 200
        assert r_in2.json()["ngayTu"] == "16/12/2026"
        assert r_in2.json()["ngayDen"] == "17/12/2026"

        # Quản lý gọi /api/ca/du-lieu thấy cả 2 GV + lichSu
        du_ql = client.get("/api/ca/du-lieu").json()["soCai"]
        assert len(du_ql["gv"]["GV An"]) == 2
        assert len(du_ql["gv"]["Minh Thư"]) == 1
        assert len(du_ql["lichSu"]) == 2

        # GV gọi /api/ca/du-lieu chỉ thấy đúng mình và KHÔNG thấy lichSu
        active_user["me"] = Me(id="GV1", name="GV An", role="gv", ca_role="gv")
        du_gv = client.get("/api/ca/du-lieu").json()["soCai"]
        assert list(du_gv["gv"].keys()) == ["GV An"]
        assert "lichSu" not in du_gv

        # 5) Xem trước nạp lại ngày 16/12 -> cảnh báo ghi đè 16/12
        active_user["me"] = Me(id="QL1", name="Quản Lý Giả", role="ql", ca_role="ql")
        r_ov = client.post("/api/ca/so-cai/xem-truoc", json={"files": [{"name": "SO_CAI_FINAL_WU_16_12.xlsx", "content_b64": _b64(f16)}], "cheDo": "gop"})
        assert r_ov.json()["ngayGhiDe"] == ["16/12"]

        # 6) Xoá riêng ngày 17/12 -> chỉ còn ngày 16/12
        d17 = (dt.date(2026, 12, 17) - dt.date(2026, 11, 2)).days
        r_del = client.post("/api/ca/so-cai/xoa-ngay", json={"ngays": [d17]})
        assert r_del.status_code == 200
        assert r_del.json()["daXoa"] == 1
        du_after = client.get("/api/ca/du-lieu").json()["soCai"]
        assert len(du_after["gv"]["GV An"]) == 1

        # Kiểm tra nhật ký AuditLog đã ghi lại đầy đủ
        with Session() as db:
            logs = list(db.scalars(select(CM.AuditLog).order_by(CM.AuditLog.id)))
            assert any("Nhập sổ cái audit WU" in x.detail for x in logs)
            assert any("Xoá dữ liệu sổ cái audit WU" in x.detail for x in logs)
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------- 17/12 SỞ XÂY DỰNG soát
HDR = ["STT", "Ngày", "Giáo viên", "Ca", "Học viên", "Loại việc", "WU", "Kết quả", "Lời GV", "Ghi chú"]


def test_o_la_khong_doan_ma_bao_dung_dong_va_khong_nhan_ca_file():
    """Trước: kết quả trống / "Chờ QL chốt" thành Không đạt (WU 0), ca lạ thành Sáng, loại lạ thành Râu ria, "Chưa đạt" thành Đạt."""
    import pytest

    for dong, chu in (
        ([7, "16/12/2026", "GV An", "Sáng", "HV A", "Sửa bài", 1.5, "Chờ QL chốt", "", ""], 'kết quả "Chờ QL chốt"'),
        ([8, "16/12/2026", "GV An", "Sáng", "HV A", "Sửa bài", 1.5, "", "", ""], 'kết quả ""'),
        ([9, "16/12/2026", "GV An", "Sáng", "HV A", "Sửa bài", 1.5, "Chưa đạt", "", ""], 'kết quả "Chưa đạt"'),
        ([10, "16/12/2026", "GV An", "Đêm", "HV A", "Sửa bài", 1.5, "Đạt", "", ""], 'ca "Đêm"'),
        ([11, "16/12/2026", "GV An", "Sáng", "HV A", "Dạy kèm", 1.5, "Đạt", "", ""], 'loại việc "Dạy kèm"'),
        # 18/12 Uỷ ban W1: ô WU trống hay ghi chữ trước thành 0 WU, không báo
        ([12, "16/12/2026", "GV An", "Sáng", "HV A", "Sửa bài", None, "Đạt", "", ""], 'WU ""'),
        ([13, "16/12/2026", "GV An", "Sáng", "HV A", "Sửa bài", "hai", "Đạt", "", ""], 'WU "hai"'),
        ([14, "16/12/2026", "GV An", "Sáng", "HV A", "Sửa bài", "", "Không đạt", "", ""], 'WU ""'),
    ):
        raw = _make_xlsx("SO_CAI_CHI_TIET", [HDR, [1, "16/12/2026", "GV An", "Tối", "HV B", "Sửa bài", 1.0, "Đạt", "", ""], dong])
        with pytest.raises(ValueError) as e:
            parse_so_cai_xlsx(raw, "f.xlsx", {"gv an": "GV An"})
        assert f"STT {dong[0]}: {chu}" in str(e.value) and "Chưa nhập gì" in str(e.value)
    ok = _make_xlsx("SO_CAI_CHI_TIET", [HDR, [1, "16/12/2026", "GV An", "Tối", "HV B", "Sửa bài", 1.0, "Đạt, kèm nhắc", "", ""]])
    assert parse_so_cai_xlsx(ok, "f.xlsx", {"gv an": "GV An"})["gv"]["GV An"][0][4] == 2
    so_chu = _make_xlsx("SO_CAI_CHI_TIET", [HDR, [1, "16/12/2026", "GV An", "Tối", "HV B", "Sửa bài", "1,5", "Đạt", "", ""],
                                            [2, "16/12/2026", "GV An", "Tối", "HV C", "Sửa bài", 0, "Không đạt", "", ""]])
    ds = parse_so_cai_xlsx(so_chu, "f.xlsx", {"gv an": "GV An"})["gv"]["GV An"]
    assert [x[3] for x in ds] == [1.5, 0.0]  # "1,5" và số 0 vẫn nhận


def test_file_sai_thi_400_va_so_cai_cu_giu_nguyen_ban_truoc_lay_lai_duoc():
    client, Session, active_user = _setup_client()
    try:
        f16 = _make_xlsx("SO_CAI_CHI_TIET", [HDR, [1, "16/12/2026", "GV An", "Sáng", "HV A", "Sửa bài", 1.5, "Đạt", "", ""]])
        f17 = _make_xlsx("SO_CAI_CHI_TIET", [HDR, [1, "17/12/2026", "GV An", "Tối", "HV C", "Sửa bài", 2.0, "Đạt", "", ""]])
        sai = _make_xlsx("SO_CAI_CHI_TIET", [HDR, [1, "17/12/2026", "GV An", "Tối", "HV C", "Sửa bài", 2.0, "Chờ QL", "", ""]])
        nap = lambda f, che="gop": client.post("/api/ca/so-cai/nhap", json={"files": [{"name": "x.xlsx", "content_b64": _b64(f)}], "cheDo": che})  # noqa: E731
        assert nap(f16).status_code == 200
        r = nap(sai)
        assert r.status_code == 400 and "STT 1" in r.json()["detail"]
        with Session() as db:
            assert len(db.get(M.CaNguon, "so-cai").data["gv"]["GV An"]) == 1  # file sai không đụng sổ cái
        assert nap(f17, "thay").status_code == 200
        with Session() as db:
            truoc = db.get(M.CaNguon, "so-cai-truoc").data
            assert [x[0] for x in truoc["gv"]["GV An"]] == [(dt.date(2026, 12, 16) - dt.date(2026, 11, 2)).days]
        d17 = (dt.date(2026, 12, 17) - dt.date(2026, 11, 2)).days
        assert client.post("/api/ca/so-cai/xoa-ngay", json={"ngays": [d17]}).status_code == 200
        with Session() as db:
            assert db.get(M.CaNguon, "so-cai") is None  # xoá hết ngày thì xoá bản ghi sổ cái
            assert [x[0] for x in db.get(M.CaNguon, "so-cai-truoc").data["gv"]["GV An"]] == [d17]  # nhưng vẫn còn bản trước khi xoá
        active_user["me"] = Me(id="GV1", name="GV An", role="gv", ca_role="gv")
        assert client.post("/api/ca/so-cai/xoa-ngay", json={"ngays": [d17]}).status_code == 403
        assert nap(f16).status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_khoang_txt_ghi_dung_cac_ngay_that():
    # 19/12 BÍ THƯ: lịch sử nhập ghi đúng các ngày có trong lượt, không ghi min–max lẫn ngày không có
    from app.dang_ky_ca.so_cai import _khoang_txt

    assert _khoang_txt([]) == ""
    assert _khoang_txt([25]) == "27/11"
    assert _khoang_txt([7, 8, 9, 10, 11, 12, 25, 26, 27]) == "09/11–14/11, 27/11–29/11"
    assert _khoang_txt({30, 28, 29, 40}) == "30/11–02/12, 12/12"
