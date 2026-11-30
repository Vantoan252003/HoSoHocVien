#!/bin/sh
# Chép bản web mới nhất vào dự án Apps Script. Bản web gốc không chứa dữ liệu thật.
cd "$(dirname "$0")" || exit 1
GOC=../../../demo/ho-so-hoc-vien-thu.html
if grep -q "DU_LIEU_THAT=" "$GOC"; then echo "Bản gốc có dữ liệu thật, dừng."; exit 1; fi
cp "$GOC" trang.html && echo "Đã chép trang.html ($(wc -c < trang.html) byte)"
