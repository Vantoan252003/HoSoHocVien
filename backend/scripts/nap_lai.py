"""Nạp cập nhật dữ liệu sheet mới vào app Hồ sơ (13/12) — giữ mọi thứ người dùng đã sửa trên web.

Máy chủ Trợ lý mỗi sáng tải sheet rồi dựng lại file Ho-so-hoc-vien-DU-LIEU-THAT.html (thư mục TRO_LY_DIR trong .env).
Lệnh này được launchd gọi 15 phút một lần (scripts/tu-dong/com.kimlanmusic.ho-so-nap-lai.plist):
  - 01:00–07:00 không chạy (giờ quét đêm).
  - File HTML không mới hơn lần nạp trước → thôi, không làm gì.
  - File vừa ghi chưa đủ 2 phút, hoặc máy chủ Trợ lý đang dựng lại → đợi lượt sau.
  - Sheet Sales đổi → gộp lại số doanh thu cho khung Giám đốc (app/giam_doc/gop.py), chạy riêng với phần nạp hồ sơ.
  - Sao lưu cơ sở dữ liệu (sao-luu/tu-dong/, giữ 14 bản) → nạp cập nhật trong MỘT giao dịch (app/ho_so/nap_lai.py).
  - Hỏng: giữ nguyên dữ liệu cũ, ghi lý do; quản lý thấy một dòng đỏ ở dải THÔNG BÁO. Bản HTML đó không thử lại (đợi bản sau).
App tự thấy dữ liệu mới (không cần khởi động lại).

  - 19/12: sheet Đăng ký ca tải về mới (TRO_LY_DIR/sheet-tai-ve/DANG-KY-CA_*.xlsx) → nạp lại bản ca-that (giờ, WU từng ca)
    cho tab Kết quả, Kết quả đội, Chi phí, Phiếu lương. Chạy riêng, hỏng chỉ ghi log. Trước 19/12 chỉ nạp tay (lần cuối 01/12).

Cách chạy tay (trong thư mục backend):
    .venv/bin/python -m scripts.nap_lai --thu     chạy thử: nạp rồi bỏ, in số đếm, không ghi gì
    .venv/bin/python -m scripts.nap_lai --ep      nạp ngay (bỏ qua giờ 01–07 và mốc file), vẫn sao lưu trước
Log chỉ có số đếm và giờ, không có dữ liệu học viên.
"""
from __future__ import annotations

import argparse
import datetime as dt
import fcntl
import json
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import app.models_all  # noqa: E402,F401
from app.core.config import get_settings  # noqa: E402
from app.core.db import SessionLocal  # noqa: E402
from app.giam_doc import gop  # noqa: E402
from app.ho_so import models as M  # noqa: E402
from app.ho_so.nap_lai import LoiNap, cap_nhat  # noqa: E402
from app.ho_so.nap_sheet import read_blobs  # noqa: E402

BACKEND = Path(__file__).resolve().parent.parent
GOC = BACKEND.parent
SAO_LUU = GOC / "sao-luu" / "tu-dong"
GIU_SAO_LUU = 14
TEN_HTML = "Ho-so-hoc-vien-DU-LIEU-THAT.html"
KHOA = "nap_lai"  # data_snapshots.key giữ trạng thái lần nạp
KHOA_CA = "nap_ca"  # lần nạp sheet Đăng ký ca hỏng gần nhất (không thử lại cùng file)
DOI_FILE_GIAY = 120
GIO_NGHI = (1, 7)


def log(msg: str) -> None:
    print(f"{dt.datetime.now():%Y-%m-%d %H:%M:%S} {msg}", flush=True)


def doc_tt(db) -> dict:
    s = db.get(M.DataSnapshot, KHOA)
    if s is not None:
        return dict(s.value)
    # Chưa từng chạy: lần nạp gần nhất là import_html (data_snapshots.main.nap_luc). File cũ hơn lúc đó = đã nạp rồi.
    main = db.get(M.DataSnapshot, "main")
    luc = (main.value or {}).get("nap_luc") if main else None
    return {"mtime_ok": dt.datetime.fromisoformat(luc).timestamp() if luc else 0, "luc_ok": luc}


def ghi_tt(tt: dict) -> None:
    db = SessionLocal()
    try:
        s = db.get(M.DataSnapshot, KHOA)
        if s is None:
            db.add(M.DataSnapshot(key=KHOA, value=tt))
        else:
            s.value = tt
        db.commit()
    finally:
        db.close()


def sao_luu(now: dt.datetime) -> Path:
    st = get_settings()
    SAO_LUU.mkdir(parents=True, exist_ok=True)
    out = SAO_LUU / f"ho-so-{now:%Y%m%d-%H%M}.sql.gz"
    env = {**os.environ, "MYSQL_PWD": st.db_password, "PATH": f"{Path.home()}/.local/bin:/usr/bin:/bin"}
    old = os.umask(0o077)
    try:
        with out.open("wb") as f:
            dump = subprocess.Popen(["mysqldump", "--single-transaction", "--no-tablespaces", "-h", st.db_host, "-P", str(st.db_port), "-u", st.db_user, st.db_name],
                                    stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
            gz = subprocess.run(["gzip", "-c"], stdin=dump.stdout, stdout=f, check=False)
            dump.stdout.close()
            err = dump.stderr.read().decode(errors="replace")
            dump.wait()
    finally:
        os.umask(old)
    if dump.returncode != 0 or gz.returncode != 0 or out.stat().st_size < 50_000:
        out.unlink(missing_ok=True)
        raise RuntimeError(f"sao lưu hỏng ({err.strip().splitlines()[-1][:120] if err.strip() else 'file quá nhỏ'})")
    for p in sorted(SAO_LUU.glob("ho-so-*.sql.gz"))[:-GIU_SAO_LUU]:
        p.unlink()
    return out


def tro_ly_dang_dung(html: Path) -> bool:
    """Máy chủ Trợ lý đang dựng lại (dong-bo.json: dang=true, bắt đầu chưa quá 30 phút)."""
    try:
        o = json.loads((html.parent / "dong-bo.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return False
    if not o.get("dang"):
        return False
    try:
        bd = dt.datetime.fromisoformat(str(o.get("batDau")).replace("Z", "+00:00"))
        return (dt.datetime.now(dt.timezone.utc) - bd).total_seconds() < 1800
    except ValueError:
        return False


def gop_doanh_thu(st) -> None:
    """14/12: số doanh thu cho khung Giám đốc, gộp lại khi sheet Sales đổi. Hỏng thì chỉ ghi log, không đụng lượt nạp hồ sơ."""
    if not st.tro_ly_dir or st.giam_doc_path is None:
        return
    try:
        if cau := gop.cap_nhat(Path(st.tro_ly_dir) / gop.TEN_SHEET, st.giam_doc_path):
            log(cau)
    except Exception as e:  # noqa: BLE001
        log(f"doanh thu hỏng: {type(e).__name__}")


def nap_sheet_ca(st) -> None:
    """19/12: sheet Đăng ký ca mới tải về → thay bản ca-that. Đã nạp file này rồi, hoặc file này từng hỏng, thì thôi.
    Chỉ đọc file trên máy, không ghi sheet, không đụng lịch đăng ký trên web."""
    if not st.tro_ly_dir:
        return
    fs = sorted(Path(st.tro_ly_dir, "sheet-tai-ve").glob("DANG-KY-CA_*.xlsx"))
    if not fs or dt.datetime.now().timestamp() - fs[-1].stat().st_mtime < DOI_FILE_GIAY:
        return
    f = fs[-1]
    from app.dang_ky_ca import models as CA
    from scripts import nap_ca
    db = SessionLocal()
    try:
        cu = db.get(CA.CaNguon, "ca-that")
        tt = db.get(M.DataSnapshot, KHOA_CA)
        if (cu and (cu.data or {}).get("nguon") == f.name) or (tt and (tt.value or {}).get("loi_file") == f.name):
            return
        try:
            cau = nap_ca.nap_ca_that(db, str(f))
            db.commit()
            log(f"{cau} · file {f.name}")
        except (Exception, SystemExit) as e:  # noqa: BLE001  (doc_ca báo file hỏng bằng SystemExit)
            db.rollback()
            ly = (str(e) if isinstance(e, (SystemExit, ValueError, KeyError)) else type(e).__name__)[:200]
            log(f"sheet Đăng ký ca hỏng (giữ bản cũ): {ly} · file {f.name}")
            v = {"loi_file": f.name, "loi": ly, "loi_luc": dt.datetime.now().isoformat(timespec="seconds")}
            if tt is None:
                db.add(M.DataSnapshot(key=KHOA_CA, value=v))
            else:
                tt.value = v
            db.commit()
    finally:
        db.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--thu", action="store_true", help="chạy thử: nạp rồi bỏ, không ghi gì")
    ap.add_argument("--ep", action="store_true", help="nạp ngay, bỏ qua giờ nghỉ và mốc file")
    ap.add_argument("--html", type=Path, help=f"file khác (mặc định TRO_LY_DIR/{TEN_HTML})")
    a = ap.parse_args()
    now = dt.datetime.now()
    tay = a.thu or a.ep

    if not tay and GIO_NGHI[0] <= now.hour < GIO_NGHI[1]:
        return 0
    SAO_LUU.mkdir(parents=True, exist_ok=True)
    lock = open(SAO_LUU / ".nap-lai.lock", "w")  # nằm trong sao-luu/ (git bỏ qua)
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        log("bỏ lượt: đang có lượt nạp khác")
        return 0

    st = get_settings()
    if not a.thu:
        gop_doanh_thu(st)
        nap_sheet_ca(st)
    html = a.html or (Path(st.tro_ly_dir) / TEN_HTML if st.tro_ly_dir else None)
    if html is None or not html.exists():
        log("hỏng: không thấy file HTML dữ liệu sheet (kiểm TRO_LY_DIR trong .env)")
        return 1
    mtime = html.stat().st_mtime

    # BÍ THƯ 20/12 (sổ nợ SXD mục 1, bước 1): nạp lại KHÔNG tạo bảng. Nạp lại chạy từ cây đang sửa mỗi 15 phút, nên model viết dở
    # từng thành bảng thật (19/12). Bảng mới chỉ sinh khi khởi động lại máy chủ web (main.py). sheet_baselines đã có trên CSDL thật.
    db = SessionLocal()
    try:
        tt = doc_tt(db)
    finally:
        db.close()
    if not tay:
        if mtime <= tt.get("mtime_ok", 0) or mtime == tt.get("loi_mtime"):
            return 0
        if now.timestamp() - mtime < DOI_FILE_GIAY or tro_ly_dang_dung(html):
            log("đợi lượt sau: file dữ liệu vừa ghi / máy chủ Trợ lý đang dựng lại")
            return 0

    file_luc = dt.datetime.fromtimestamp(mtime).isoformat(timespec="seconds")
    try:
        bk = None if a.thu else sao_luu(now)
        D, S = read_blobs(html)
        db = SessionLocal()
        try:
            kq = cap_nhat(db, D, S, html.name, now)
            if a.thu:
                db.rollback()
            else:
                db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()
    except Exception as e:  # noqa: BLE001
        ly_do = str(e) if isinstance(e, (LoiNap, RuntimeError, ValueError)) and not type(e).__module__.startswith("sqlalchemy") else type(e).__name__
        ly_do = ly_do[:200]
        log(f"hỏng ({'chạy thử' if a.thu else 'giữ dữ liệu cũ'}): {ly_do} · file dựng {file_luc}")
        if not a.thu:
            ghi_tt({**tt, "loi": ly_do, "loi_luc": now.isoformat(timespec="seconds"), "loi_mtime": mtime, "loi_file": file_luc})
        return 1

    tom = " · ".join(f"{k}={v}" for k, v in sorted(kq.items()))
    if a.thu:
        log(f"chạy thử xong (đã bỏ, không ghi): {tom}")
        return 0
    ghi_tt({"mtime_ok": mtime, "file_ok": file_luc, "luc_ok": now.isoformat(timespec="seconds"), "kq": kq, "sao_luu": bk.name if bk else None})
    log(f"nạp xong · file dựng {file_luc} · sao lưu {bk.name if bk else '-'} · {tom}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
