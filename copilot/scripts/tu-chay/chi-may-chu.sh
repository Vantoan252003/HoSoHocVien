#!/bin/zsh
# 06/12/2026: thầy chép toàn bộ máy cũ sang MacBook M3 Max bằng Trợ lý Di chuyển.
# Khoá này để Trợ lý, máy quét, xuất hoá đơn CHỈ chạy trên MÁY CHỦ (MacBook M1 cũ),
# tránh 2 máy cùng quét / nhắn trùng học viên / gửi kế toán 2 lần.
# Máy khác: ghi 1 dòng log rồi ngủ yên (không thoát, để launchd không bật lại liên tục).
#
# Dùng:  chi-may-chu.sh <lệnh> [tham số...]    → chạy lệnh nếu đúng máy chủ
#        chi-may-chu.sh --kiem                  → in "may-chu" hoặc "khong-phai-may-chu" (thoát 0 / 1)
# Đổi máy chủ: sửa file uuid-may-m1.txt (lấy bằng: ioreg -rd1 -c IOPlatformExpertDevice | grep IOPlatformUUID)
# Số máy thật KHÔNG để trên git: ghi 1 dòng vào ~/.config/kimlanmusic/uuid-may-m1.txt (hoặc biến UUID_MAY_M1).
MAY_CHU_UUID="${UUID_MAY_M1:-$(/bin/cat "$HOME/.config/kimlanmusic/uuid-may-m1.txt" 2>/dev/null)}"   # MacBook Pro M1 2020 (MacBookPro17,1)
uuid=$(/usr/sbin/ioreg -rd1 -c IOPlatformExpertDevice | /usr/bin/awk -F'"' '/IOPlatformUUID/{print $4}')
# Chưa khai số máy M1 ⇒ không biết đang ở máy nào ⇒ không chạy (thà không chạy còn hơn 2 máy cùng chạy).
if [ -z "$MAY_CHU_UUID" ]; then
  echo "$(date '+%d/%m %H:%M:%S') CHƯA KHAI SỐ MÁY M1 (~/.config/kimlanmusic/uuid-may-m1.txt) — không chạy: $*"
  [ "${1:-}" = "--kiem" ] && exit 1
  exec /bin/sleep 2147483647
fi

if [ "${1:-}" = "--kiem" ]; then
  [ "$uuid" = "$MAY_CHU_UUID" ] && { echo may-chu; exit 0; } || { echo khong-phai-may-chu; exit 1; }
fi
if [ "$uuid" != "$MAY_CHU_UUID" ]; then
  echo "$(date '+%d/%m %H:%M:%S') KHÔNG PHẢI MÁY CHỦ ($(sysctl -n hw.model)) — không chạy: $*"
  exec /bin/sleep 2147483647
fi
exec "$@"
