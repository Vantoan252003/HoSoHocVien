#!/bin/zsh
# Sao lưu toàn bộ dữ liệu ra 1 file .sql.gz trong thư mục sao-luu/ (giữ riêng trên máy này).
set -e
export PATH="$HOME/.local/bin:$PATH"
GOC="$(cd "$(dirname "$0")/.." && pwd)"
MY="$HOME/.local/var/mysql"
ROOT=$(grep '^root=' "$MY/mat-khau.txt" | cut -d= -f2)
mkdir -p "$GOC/sao-luu" && chmod 700 "$GOC/sao-luu"
F="$GOC/sao-luu/ho-so-$(date +%Y%m%d-%H%M).sql.gz"
mysqldump --socket="$MY/mysql.sock" -uroot -p"$ROOT" --single-transaction ho_so_hoc_vien 2>/dev/null | gzip > "$F"
chmod 600 "$F"
echo "Đã sao lưu: $F"
