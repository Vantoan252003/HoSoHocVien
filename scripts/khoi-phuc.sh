#!/usr/bin/env bash
# Khôi phục CSDL Hồ sơ từ một file do scripts/sao-luu.sh tạo.
#
#   scripts/khoi-phuc.sh FILE --vao TEN_CSDL   nạp vào CSDL khác (thử, kiểm tra file)
#   scripts/khoi-phuc.sh FILE --that           đè lên CSDL đang dùng (DB_NAME)
#
# Các bước:
#   1. Kiểm file: giải nén được, có dòng kết thúc, không tự chuyển sang CSDL khác.
#   2. Hỏi gõ lại đúng tên CSDL đích để xác nhận.
#   3. CSDL đích đang có bảng: sao lưu nó trước (nhãn truoc-khoi-phuc). Sao lưu hỏng thì dừng.
#   4. Xoá mọi bảng, view trong CSDL đích, nạp file, đếm lại số bảng.
# Đè lên DB_NAME bắt buộc có --that. Tắt app và lịch nạp tự động trước khi đè.
# Cách nối CSDL: xem scripts/lib-csdl.sh.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib-csdl.sh"

FILE=""; VAO=""; THAT=0; truoc=""
while [ $# -gt 0 ]; do
  case "$1" in
    --vao) VAO="${2:-}"; shift 2 ;;
    --that) THAT=1; shift ;;
    -h|--help) sed -n '2,14p' "$0"; exit 0 ;;
    -*) loi "không hiểu tham số: $1" ;;
    *) [ -z "$FILE" ] || loi "chỉ nhận một file"; FILE="$1"; shift ;;
  esac
done
[ -n "$FILE" ] || loi "thiếu file. Xem: $0 --help"

if [ "$THAT" = 1 ]; then
  [ -z "$VAO" ] || [ "$VAO" = "$DB_NAME" ] || loi "--that chỉ dùng cho CSDL đang dùng ($DB_NAME). Nạp vào CSDL khác thì bỏ --that."
  DICH="$DB_NAME"
else
  [ -n "$VAO" ] || loi "chưa chọn CSDL đích. Thử thì dùng --vao TEN_CSDL; đè lên $DB_NAME thì thêm --that."
  [ "$VAO" != "$DB_NAME" ] || loi "$VAO là CSDL đang dùng. Muốn đè lên thì phải thêm --that."
  DICH="$VAO"
fi
ten_hop_le "$DICH" || loi "tên CSDL không hợp lệ: $DICH"

echo "Kiểm file…"
kiem_file "$FILE"
tao_cnf

co=$(mysql_cnf -N -B -e "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='$DICH'")
so_bang=0
if [ "$co" = "1" ]; then
  so_bang=$(mysql_cnf -N -B -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DICH'")
fi

echo
echo "File:      $FILE"
echo "CSDL đích: $DICH$([ "$THAT" = 1 ] && echo '  (CSDL ĐANG DÙNG)')"
if [ "$co" = "1" ]; then
  echo "Hiện có:   $so_bang bảng. Toàn bộ sẽ bị thay bằng nội dung file."
else
  echo "Hiện có:   chưa có CSDL này, sẽ tạo mới."
fi
printf 'Gõ lại đúng tên CSDL đích để tiếp tục: '
IFS= read -r go || go=""
[ "$go" = "$DICH" ] || loi "tên gõ vào không khớp. Không làm gì."

if [ "$so_bang" -gt 0 ]; then
  echo "Sao lưu $DICH trước khi đè…"
  # SAO_LUU_GIU=0: không để lượt dọn bản cũ xoá mất chính file sắp nạp.
  truoc=$(DB_NAME="$DICH" SAO_LUU_GIU=0 "$GOC/scripts/sao-luu.sh" --nhan truoc-khoi-phuc) \
    || loi "sao lưu trước khi đè bị hỏng. Không khôi phục."
  echo "Bản cũ: $truoc"
fi

if [ "$co" != "1" ]; then
  mysql_cnf -e "CREATE DATABASE \`$DICH\` CHARACTER SET utf8mb4" \
    || loi "không tạo được CSDL $DICH (tài khoản $DB_USER có quyền tạo không?)"
fi

echo "Nạp file vào $DICH…"
{
  echo "SET FOREIGN_KEY_CHECKS=0;"
  mysql_cnf -N -B -e "SELECT CONCAT('DROP ', IF(table_type='VIEW','VIEW','TABLE'), ' IF EXISTS \`', table_name, '\`;')
                      FROM information_schema.tables WHERE table_schema='$DICH'"
  gzip -dc "$FILE"
  echo "SET FOREIGN_KEY_CHECKS=1;"
} | mysql_cnf --database="$DICH" \
  || loi "nạp hỏng giữa chừng. CSDL $DICH có thể đang dở.${truoc:+ Bản trước khi đè: $truoc}"

sau=$(mysql_cnf -N -B -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DICH'")
echo "Xong: $DICH có $sau bảng."
[ "$THAT" = 1 ] && echo "Khởi động lại app và bật lại lịch nạp tự động."
exit 0
