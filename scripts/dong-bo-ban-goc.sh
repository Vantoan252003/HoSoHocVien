#!/bin/zsh
# Chép bản gốc (demo/*.html — chuẩn để so) và tài liệu cũ từ thư mục cũ VIBECODE TEAM SB vào kho này (thư mục ban-goc/, cùng bố cục với thư mục cũ).
#   ./scripts/dong-bo-ban-goc.sh
# Thư mục cũ vẫn là nơi giữ và sửa bản gốc. Lệnh này chỉ chép sang, KHÔNG chép: Excel, CSV, PDF, dữ liệu riêng (data-private),
# file bí mật (bi-mat*, khoa*.txt). Không đẩy lên GitHub — đẩy thì Claude lo.
set -e
CU="${BAN_GOC_DIR:-$HOME/Documents/VIBECODE TEAM SB}"
GOC="$(cd "$(dirname "$0")/.." && pwd)"
[[ -d "$CU/demo" ]] || { echo "✗ Không thấy $CU/demo"; exit 1; }
CHAN=(--exclude .DS_Store --exclude '*.xlsx' --exclude '*.xls' --exclude '*.csv' --exclude '*.pdf' --exclude 'data-private/' --exclude 'bi-mat*' --exclude 'khoa*.txt' --exclude '__pycache__/')
mkdir -p "$GOC/ban-goc/demo" "$GOC/ban-goc/docs"
rsync -a --delete "${CHAN[@]}" "$CU/demo/" "$GOC/ban-goc/demo/"
rsync -a --delete "${CHAN[@]}" "$CU/docs/" "$GOC/ban-goc/docs/"
for f in "$CU"/*.md(N); do cp "$f" "$GOC/ban-goc/"; done
echo "• Đã chép bản gốc (ban-goc/demo), tài liệu (ban-goc/docs) và các file .md gốc vào ban-goc/."
