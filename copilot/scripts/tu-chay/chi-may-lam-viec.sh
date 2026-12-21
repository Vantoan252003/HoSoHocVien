#!/bin/zsh
# 06/12/2026 (thầy chốt): Trợ lý (máy chủ 8787, web Hồ sơ 8765, quét nhắc, quét bảo lưu, quét đêm)
# chạy ở MÁY LÀM VIỆC (MacBook M3 Max) — tức mọi máy KHÔNG PHẢI máy M1 cũ.
# Máy M1 cũ chỉ giữ: xuất hoá đơn (chi-may-chu.sh), cấp quyền video + canh thư Dũng, video back up.
# Trên máy M1 cũ: ghi 1 dòng log rồi ngủ yên (không thoát, để launchd không bật lại liên tục).
# Dùng:  chi-may-lam-viec.sh <lệnh> [tham số...]   |   chi-may-lam-viec.sh --kiem
# Số máy thật KHÔNG để trên git: ghi 1 dòng vào ~/.config/kimlanmusic/uuid-may-m1.txt (hoặc biến UUID_MAY_M1).
MAY_CU_UUID="${UUID_MAY_M1:-$(/bin/cat "$HOME/.config/kimlanmusic/uuid-may-m1.txt" 2>/dev/null)}"   # MacBook Pro M1 2020 = máy chủ hoá đơn
uuid=$(/usr/sbin/ioreg -rd1 -c IOPlatformExpertDevice | /usr/bin/awk -F'"' '/IOPlatformUUID/{print $4}')
# Chưa khai số máy M1 ⇒ không biết đang ở máy nào ⇒ không chạy (thà không chạy còn hơn 2 máy cùng chạy).
if [ -z "$MAY_CU_UUID" ]; then
  echo "$(date '+%d/%m %H:%M:%S') CHƯA KHAI SỐ MÁY M1 (~/.config/kimlanmusic/uuid-may-m1.txt) — không chạy: $*"
  [ "${1:-}" = "--kiem" ] && exit 1
  exec /bin/sleep 2147483647
fi
if [ "${1:-}" = "--kiem" ]; then
  [ "$uuid" != "$MAY_CU_UUID" ] && { echo may-lam-viec; exit 0; } || { echo may-cu-khong-chay-tro-ly; exit 1; }
fi
if [ "$uuid" = "$MAY_CU_UUID" ]; then
  echo "$(date '+%d/%m %H:%M:%S') MÁY CŨ — Trợ lý đã dời sang máy làm việc, không chạy: $*"
  exec /bin/sleep 2147483647
fi
exec "$@"
