"""Nạp dữ liệu từ file HTML cũ (Ho-so-hoc-vien-DU-LIEU-THAT.html) vào MySQL.

Cách chạy (trong thư mục backend):
    uv run python -m scripts.import_html "/đường/dẫn/Ho-so-hoc-vien-DU-LIEU-THAT.html" --reset

--reset   xoá hết bảng rồi tạo lại (mất mọi thay đổi đã làm trên web).
Không có --reset mà cơ sở dữ liệu đã có hồ sơ thì script dừng, để không ghi đè.
Nạp lại hằng ngày mà GIỮ việc sửa trên web: dùng scripts/nap_lai.py (13/12), không dùng --reset.

Lần đầu chạy, script tạo mã đăng nhập 6 số cho từng nhân sự và ghi vào backend/ma-dang-nhap.txt
(chỉ người dùng máy này đọc được). Phát mã cho từng người xong thì xoá file đó.
"""
from __future__ import annotations

import argparse
import datetime as dt
import os
import sys
from pathlib import Path

from sqlalchemy import func, insert, select

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import app.models_all  # noqa: E402,F401  (nạp đủ bảng của mọi công cụ trước create_all)
from app.core import models as CM  # noqa: E402
from app.core.db import Base, SessionLocal, engine  # noqa: E402
from app.ho_so import models as M  # noqa: E402
from app.ho_so import nap_sheet  # noqa: E402
from app.core.security import hash_code, new_code  # noqa: E402

BACKEND = Path(__file__).resolve().parent.parent

# Nhân sự (chép từ khối NHAN_SU_CHUNG của bản HTML). id cố định, không bao giờ đổi.
STAFF = [
    ("NS01", "Trần Huy", "Huy", "gv", "gv", None),
    ("NS02", "Thành Vinh", "Th.Vinh", "gv", "gv", None),
    ("NS03", "Đức Hiếu", "Hiếu", "gv", "gv", None),
    ("NS04", "Vĩnh Thiệu", "Thiệu", "gv", "gv", None),
    ("NS05", "Phú Trung", "Trung", "gv", "gv", None),
    ("NS06", "Tuấn Vinh", "T.Vinh", "gv", "gv", None),
    ("NS07", "Minh Thư", "Thư", "gv", "gv", None),
    ("NS08", "Gia Hoà", "Hoà", "gv", "gv", None),
    ("NS09", "Xuân Nhiên", "Nhiên", "gv", "gv", None),
    ("NS10", "Công Nguyên", "Nguyên", "gv", "gv", None),
    ("NS11", "Ngọc Mỹ", "Mỹ", "gv", "gv", None),
    ("NS12", "Thầy Minh", None, "ql", "ql", None),
    ("NS13", "Dũng", None, "ql", "ql", None),
    ("NS14", "CSKH 1", None, "cskh", None, None),
    ("NS15", "CSKH 2", None, "cskh", None, None),
    ("NS16", "Sales 1", None, "sales", None, "sales"),
    ("NS17", "Sales 2", None, "sales", None, "sales"),
]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("html", type=Path)
    ap.add_argument("--reset", action="store_true", help="xoá và tạo lại mọi bảng")
    a = ap.parse_args()

    D, S = nap_sheet.read_blobs(a.html)
    print(f"Đọc được {len(D['hv'])} hồ sơ, {len((S or {}).get('ds', []))} đơn Sales.")

    if a.reset:
        Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)

    db = SessionLocal()
    if db.scalar(select(func.count()).select_from(M.Enrollment)):
        raise SystemExit("Cơ sở dữ liệu đã có hồ sơ. Muốn nạp lại từ đầu thì thêm --reset. Nạp cập nhật hằng ngày: scripts/nap_lai.py")

    # ---- nhân sự + mã đăng nhập
    codes: dict[str, str] = {}
    taken: set[str] = set()
    rows = []
    for i, (sid, name, short, role, shift, asst) in enumerate(STAFF):
        c = new_code(taken)
        h = hash_code(c)
        taken.add(h)
        codes[sid] = c
        rows.append({"id": sid, "name": name, "short_name": short, "role": role, "shift_role": shift, "assistant_role": asst,
                     "login_code_hash": h, "failed_logins": 0, "active": True, "sort": i})
    db.execute(insert(CM.Staff), rows)

    # ---- hồ sơ, danh mục, dữ liệu máy quét (dùng chung với nạp cập nhật: app/ho_so/nap_sheet.py)
    kq = nap_sheet.nap_moi(db, D, S, a.html.name, dt.datetime.now())
    print(f"  {kq['enrollments']} mã khoá · {kq['students']} học viên · {kq['reservations']} đợt bảo lưu · {kq['extra_days']} lần cộng ngày · {kq['reminders']} lần đã nhắc (sheet)")
    db.commit()

    out = BACKEND / "ma-dang-nhap.txt"
    old = os.umask(0o077)
    try:
        with out.open("w", encoding="utf-8") as f:
            f.write("Mã đăng nhập 6 số (tạo lúc nạp dữ liệu). Gửi riêng cho từng người rồi XOÁ file này.\n\n")
            for sid, name, *_ in STAFF:
                f.write(f"{sid}  {name:<14} {codes[sid]}\n")
    finally:
        os.umask(old)
    print(f"Xong. Mã đăng nhập đã ghi vào {out}")


if __name__ == "__main__":
    main()
