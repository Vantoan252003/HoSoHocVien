"""Khung Giám đốc (14/12): doanh thu, học viên, kiểm soát. Chỉ đọc, chỉ người có tên trong GIAM_DOC_IDS (.env) vào được.

  nguon_sheet.py  đọc sheet Sales → danh sách Don. Đổi nguồn sang web Doanh thu thì chỉ thay file này.
  gop.py          gộp Don thành số theo ngày, ghi copilot/data-private/giam-doc/doanh-thu.json (không có tên, SĐT, Gmail khách)
  so_lieu.py      tính số cho từng trang từ file gộp
  hoc_vien.py     số học viên, việc tồn, việc Quản lý tự quyết (cơ sở dữ liệu web + file Trợ lý)
  api.py          /api/giam-doc/*
"""
