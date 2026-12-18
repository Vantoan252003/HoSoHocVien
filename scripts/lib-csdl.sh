# Phần dùng chung của sao-luu.sh và khoi-phuc.sh. Không chạy riêng file này.
#
# Đọc cách nối CSDL theo thứ tự: biến môi trường > file .env > mặc định.
#   DB_HOST (127.0.0.1)  DB_PORT (3306)  DB_SOCKET (trống = nối qua host:port)
#   DB_USER (hoso)       DB_PASSWORD     DB_NAME (ho_so_hoc_vien)
#   HO_SO_ENV   đường dẫn file .env (mặc định backend/.env trong kho)
#   MYSQL_BIN   thư mục chứa mysql, mysqldump nếu không có sẵn trong PATH
# Mật khẩu chỉ nằm trong một file cấu hình tạm (quyền 600), xoá khi script kết thúc.
# Không in mật khẩu, không đưa mật khẩu lên dòng lệnh.

GOC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HO_SO_ENV="${HO_SO_ENV:-$GOC/backend/.env}"

loi() { echo "LỖI: $*" >&2; exit 1; }

# Những đường dẫn cần xoá khi script kết thúc (kể cả khi lỗi hay bị ngắt).
DON=()
don_dep() { [ ${#DON[@]} -eq 0 ] || rm -rf "${DON[@]}"; }
trap don_dep EXIT
trap 'exit 130' INT TERM

# Lấy một khoá từ file .env nếu biến môi trường chưa đặt. Không chạy file .env như lệnh.
doc_env() {
  local k="$1" dong v
  [ -n "${!k+x}" ] && return 0
  [ -f "$HO_SO_ENV" ] || return 0
  dong=$(grep -E "^[[:space:]]*(export[[:space:]]+)?$k=" "$HO_SO_ENV" | tail -n 1) || return 0
  v="${dong#*=}"
  v="${v%$'\r'}"
  case "$v" in
    \"*\") v="${v#\"}"; v="${v%\"}" ;;
    \'*\') v="${v#\'}"; v="${v%\'}" ;;
  esac
  printf -v "$k" '%s' "$v"
}

for k in DB_HOST DB_PORT DB_SOCKET DB_USER DB_PASSWORD DB_NAME; do doc_env "$k"; done
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_SOCKET="${DB_SOCKET:-}"
DB_USER="${DB_USER:-hoso}"
DB_PASSWORD="${DB_PASSWORD:-}"
DB_NAME="${DB_NAME:-ho_so_hoc_vien}"

if [ -n "${MYSQL_BIN:-}" ]; then
  PATH="$MYSQL_BIN:$PATH"
elif ! command -v mysqldump >/dev/null 2>&1 && [ -x "$HOME/.local/bin/mysqldump" ]; then
  PATH="$HOME/.local/bin:$PATH"
fi
command -v mysql >/dev/null 2>&1 || loi "không tìm thấy lệnh mysql. Cài MySQL client hoặc đặt MYSQL_BIN."
command -v mysqldump >/dev/null 2>&1 || loi "không tìm thấy lệnh mysqldump. Cài MySQL client hoặc đặt MYSQL_BIN."

ten_hop_le() { [[ "$1" =~ ^[A-Za-z0-9_]{1,64}$ ]]; }
ten_hop_le "$DB_NAME" || loi "tên CSDL không hợp lệ: chỉ chữ, số, dấu gạch dưới."

# File cấu hình tạm chứa mật khẩu. Gọi một lần, dùng qua biến CNF.
tao_cnf() {
  local thu_muc
  thu_muc=$(umask 077; mktemp -d "${TMPDIR:-/tmp}/csdl.XXXXXX") || loi "không tạo được thư mục tạm"
  DON+=("$thu_muc")
  CNF="$thu_muc/client.cnf"
  local pw="${DB_PASSWORD//\\/\\\\}"
  pw="${pw//\"/\\\"}"
  (
    umask 077
    {
      echo "[client]"
      echo "user=$DB_USER"
      [ -n "$DB_PASSWORD" ] && echo "password=\"$pw\""
      if [ -n "$DB_SOCKET" ]; then
        echo "socket=$DB_SOCKET"
      else
        echo "host=$DB_HOST"
        echo "port=$DB_PORT"
      fi
      echo "default-character-set=utf8mb4"
    } > "$CNF"
  )
}

# mysql_cnf ... : chạy mysql với cấu hình tạm (phải là tham số đầu tiên).
mysql_cnf() { mysql --defaults-extra-file="$CNF" "$@"; }
mysqldump_cnf() { mysqldump --defaults-extra-file="$CNF" "$@"; }

# Kiểm một file sao lưu: giải nén được, có dòng kết thúc của mysqldump,
# không có lệnh USE hay CREATE DATABASE (nạp vào sẽ ghi sang CSDL khác).
kiem_file() {
  local f="$1"
  [ -f "$f" ] || loi "không thấy file $f"
  gzip -t "$f" 2>/dev/null || loi "file $f hỏng hoặc không phải .gz"
  gzip -dc "$f" | tail -n 1 | grep -q -- "-- Dump completed" \
    || loi "file $f không có dòng kết thúc của mysqldump (bị cắt ngang?)"
  # grep -c đọc hết file (grep -q dừng sớm, gzip bị ngắt, pipefail báo sai).
  if [ "$(gzip -dc "$f" | grep -c -E '^(USE |CREATE DATABASE )' || true)" != "0" ]; then
    loi "file $f có lệnh USE hoặc CREATE DATABASE. Chỉ nhận file do sao-luu.sh tạo."
  fi
}
