#!/usr/bin/env bash
# Sao lưu CSDL Hồ sơ ra một file .sql.gz.
#
#   scripts/sao-luu.sh                 sao lưu vào thư mục mặc định
#   scripts/sao-luu.sh --nhan truoc-X  thêm nhãn vào tên file
#
# Cách nối CSDL: xem scripts/lib-csdl.sh (biến môi trường hoặc backend/.env).
# Thêm:
#   SAO_LUU_DIR  thư mục đích (mặc định sao-luu/ trong kho, git đã bỏ qua)
#   SAO_LUU_GIU  giữ bao nhiêu bản mới nhất trong thư mục đích (mặc định 0 = giữ hết).
#                Chỉ xoá file ho-so-*.sql.gz nằm ngay trong thư mục đó.
# In ra đúng một dòng: đường dẫn file vừa tạo. Lỗi thì xoá file dở và trả mã khác 0.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib-csdl.sh"

NHAN=""
while [ $# -gt 0 ]; do
  case "$1" in
    --nhan) NHAN="${2:-}"; shift 2 ;;
    -h|--help) sed -n '2,13p' "$0"; exit 0 ;;
    *) loi "không hiểu tham số: $1" ;;
  esac
done
[ -z "$NHAN" ] || [[ "$NHAN" =~ ^[A-Za-z0-9_-]{1,40}$ ]] || loi "nhãn chỉ gồm chữ, số, - và _"

DICH="${SAO_LUU_DIR:-$GOC/sao-luu}"
GIU="${SAO_LUU_GIU:-0}"
[[ "$GIU" =~ ^[0-9]+$ ]] || loi "SAO_LUU_GIU phải là số"

mkdir -p "$DICH"
chmod 700 "$DICH"
tao_cnf

ten="ho-so-$(date +%Y%m%d-%H%M%S)${NHAN:+-$NHAN}.sql.gz"
F="$DICH/$ten"
TAM="$DICH/.$ten.dang-ghi"
DON+=("$TAM")

(
  umask 077
  mysqldump_cnf --single-transaction --quick --no-tablespaces \
    --routines --triggers --hex-blob "$DB_NAME" | gzip -c > "$TAM"
)
kiem_file "$TAM"
mv "$TAM" "$F"
chmod 600 "$F"

if [ "$GIU" -gt 0 ]; then
  # Tên file có ngày giờ nên xếp theo tên là xếp theo thời gian.
  ds=$(ls -1 "$DICH" | grep -E '^ho-so-[0-9]{8}-[0-9]{4,6}.*\.sql\.gz$' | sort || true)
  n=$(printf '%s' "$ds" | grep -c . || true)
  if [ "$n" -gt "$GIU" ]; then
    printf '%s\n' "$ds" | head -n "$((n - GIU))" | while IFS= read -r cu; do rm -f "$DICH/$cu"; done
  fi
fi

echo "$F"
