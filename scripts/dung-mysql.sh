#!/bin/zsh
# Tắt MySQL (máy chủ web thì bấm Ctrl+C ở cửa sổ đang chạy).
export PATH="$HOME/.local/bin:$PATH"
MY="$HOME/.local/var/mysql"
ROOT=$(grep '^root=' "$MY/mat-khau.txt" | cut -d= -f2)
mysqladmin --socket="$MY/mysql.sock" -uroot -p"$ROOT" shutdown 2>/dev/null && echo "Đã tắt MySQL." || echo "MySQL không chạy."
