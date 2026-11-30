#!/bin/zsh
# Bật cả hệ thống trên máy này: MySQL → backend (API, cổng 8000) → frontend (giao diện).
#   ./scripts/chay.sh        dùng hằng ngày: mở http://127.0.0.1:3000
#   ./scripts/chay.sh dev    đang sửa code (tự tải lại): mở http://127.0.0.1:5173
# Ctrl+C tắt cả backend lẫn frontend (MySQL vẫn chạy; tắt bằng ./scripts/dung-mysql.sh).
set -e
export PATH="$HOME/.local/bin:$PATH"
GOC="$(cd "$(dirname "$0")/.." && pwd)"
MY="$HOME/.local/var/mysql"

if ! mysqladmin --socket="$MY/mysql.sock" ping >/dev/null 2>&1; then
  echo "• Bật MySQL…"
  mysqld --defaults-file="$MY/my.cnf" --daemonize >/dev/null
  for i in {1..30}; do mysqladmin --socket="$MY/mysql.sock" ping >/dev/null 2>&1 && break; sleep 0.5; done
fi
echo "• MySQL đang chạy."

trap 'kill 0 2>/dev/null' EXIT INT TERM

if [[ "$1" == "dev" ]]; then
  (cd "$GOC/backend" && uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000) &
  (cd "$GOC/frontend" && npm run dev) &
  echo "• Mở trình duyệt: http://127.0.0.1:5173   (Ctrl+C để tắt)"
else
  # build lại giao diện khi code giao diện mới hơn bản đã build
  if [[ ! -f "$GOC/frontend/dist/index.html" || -n "$(find "$GOC/frontend/src" "$GOC/frontend/index.html" -newer "$GOC/frontend/dist/index.html" -print -quit)" ]]; then
    echo "• Build giao diện…"
    (cd "$GOC/frontend" && npm run build) || { echo "✗ Build giao diện lỗi (xem ở trên)."; exit 1; }
  fi
  (cd "$GOC/backend" && uv run uvicorn app.main:app --host 127.0.0.1 --port 8000) &
  (cd "$GOC/frontend" && npm run start) &
  echo "• Mở trình duyệt: http://127.0.0.1:3000   (Ctrl+C để tắt)"
fi
wait
