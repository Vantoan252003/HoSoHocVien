"""Chép khối danh tính dùng chung (demo/nhan-su-chung.js) vào 2 bản thử: Đăng ký ca và Hồ sơ học viên.
Chạy: python3 demo/dong-bo-nhan-su.py   (từ thư mục dự án)
Khối nằm giữa 2 dấu NHAN_SU_CHUNG:bat-dau và NHAN_SU_CHUNG:het. Lần đầu chưa có khối thì chèn ngay sau dấu <script> đầu tiên của phần chạy.
"""
import re, os
GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
khoi = open(os.path.join(GOC, 'demo', 'nhan-su-chung.js'), encoding='utf-8').read().strip()
MOC = {'demo/dang-ky-ca-mo-phong.html': '<script>\n(function(){\n', 'demo/ho-so-hoc-vien-thu.html': '<script>\n/* ===== Ngày ===== */\n'}
for f, moc in MOC.items():
    p = os.path.join(GOC, f)
    s = open(p, encoding='utf-8').read()
    cu = re.compile(r'/\* NHAN_SU_CHUNG:bat-dau.*?/\* NHAN_SU_CHUNG:het \*/', re.S)
    if cu.search(s):
        s = cu.sub(lambda m: khoi, s, count=1)
    else:
        assert s.count(moc) == 1, 'Không tìm thấy chỗ chèn trong ' + f
        s = s.replace(moc, moc + khoi + '\n', 1)
    # 28/11: thư viện ava DiceBear (demo/thu-vien/dicebear.js) nằm trong thẻ <script> riêng, ngay trước phần chạy
    lib = open(os.path.join(GOC, 'demo', 'thu-vien', 'dicebear.js'), encoding='utf-8').read().strip()
    assert '</script' not in lib.lower()
    cu_lib = re.compile(r'<script>/\* DICEBEAR:bat-dau.*?/\* DICEBEAR:het \*/</script>\n', re.S)
    if cu_lib.search(s):
        s = cu_lib.sub(lambda m: '<script>' + lib + '</script>\n', s, count=1)
    else:
        assert s.count(moc) == 1
        s = s.replace(moc, '<script>' + lib + '</script>\n' + moc, 1)
    # 29/11: kênh Thông báo (dải loa đầu trang) dùng chung, nằm trong thẻ <script> riêng ngay trước phần chạy
    tb = open(os.path.join(GOC, 'demo', 'thong-bao-chung.js'), encoding='utf-8').read().strip()
    assert '</script' not in tb.lower()
    cu_tb = re.compile(r'<script>/\* THONG_BAO:bat-dau.*?/\* THONG_BAO:het \*/</script>\n', re.S)
    if cu_tb.search(s):
        s = cu_tb.sub(lambda m: '<script>' + tb + '</script>\n', s, count=1)
    else:
        assert s.count(moc) == 1
        s = s.replace(moc, '<script>' + tb + '</script>\n' + moc, 1)
    open(p, 'w', encoding='utf-8').write(s)
    print('Đã đồng bộ', f)
