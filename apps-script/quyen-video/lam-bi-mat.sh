#!/bin/sh
# Tạo bi-mat.js cho Apps Script quyền video từ khoá trong data-private. Không in khoá ra màn hình.
# Dùng: sh lam-bi-mat.sh "gmail-thu-1@gmail.com,gmail-thu-2@gmail.com"
cd "$(dirname "$0")"
K=$(cat ../../data-private/quyen-video/khoa.txt)
{
  echo "// MÁY TẠO (lam-bi-mat.sh). Không chép, không gửi file này."
  echo "var KHOA_ = '$K';"
  echo "var CHI_GMAIL_ = '$1';"
  echo "var GOC_ = [{ id: '1SxQEtAhq6LbTetlat-QVX1fXtpaQGRAR', sau: 1, ten: 'NLCB 7th' }, { id: '1fEB2aI8_3yxBjgdK_Q6-dTAqNoYmdekq', sau: 2, ten: 'NLCB 2026 (8th)' }];"
} > bi-mat.js
chmod 600 bi-mat.js
echo "Đã tạo bi-mat.js ($(echo "$1" | tr ',' '\n' | grep -c @) Gmail thử)."
