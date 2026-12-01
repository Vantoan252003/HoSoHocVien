#!/bin/sh
# Tạo bi-mat.js cho Apps Script gửi thư từ khoá trong data-private. Không in khoá ra màn hình.
cd "$(dirname "$0")"
F=../../data-private/gui-thu/khoa.txt
[ -s "$F" ] || { mkdir -p ../../data-private/gui-thu; (umask 077; openssl rand -hex 32 > "$F"); }
K=$(cat "$F")
{ echo "// MÁY TẠO (lam-bi-mat.sh). Không chép, không gửi file này."; echo "var KHOA_ = '$K';"; } > bi-mat.js
chmod 600 bi-mat.js
echo "Đã tạo bi-mat.js."
