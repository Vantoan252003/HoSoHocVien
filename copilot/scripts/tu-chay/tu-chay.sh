#!/bin/bash
# 02/12/2026 thầy duyệt: "cho tự chạy cùng máy Mac". Bốn chương trình của hệ thống chạy bằng launchd của macOS:
# bật máy + đăng nhập là tự chạy, sập thì tự dậy sau 15 giây, không phụ thuộc phiên Claude nào.
#
#   may-chu        máy chủ Trợ lý, cổng 8787            (node server/server.mjs)
#   quet-nhac      máy quét nhắc trả bài, 2 phút/lượt     (chỉ đọc Pancake)
#   quet-bao-luu   máy quét đề xuất bảo lưu, 3 phút/lượt  (chỉ đọc Pancake)
#   web            web Hồ sơ + Đăng ký ca, cổng 8765      (chỉ đọc thư mục ho-so-hoc-vien)
#
# Dùng:  tu-chay.sh xem                 trạng thái cả bốn
#        tu-chay.sh cai <tên>           cài và bật một chương trình
#        tu-chay.sh lai <tên>           khởi động lại (sau khi sửa mã). may-chu: KHÔNG làm trong 01:00–07:00, đợi log im 60 giây
#        tu-chay.sh go  <tên>           tắt hẳn và gỡ khỏi tự chạy
# 06/12/2026: mọi chương trình chạy qua chi-may-chu.sh (bản chạy thật ở ~/.local/bin vì launchd không mở được file trong Tài liệu bằng zsh; bản gốc cạnh file này) — chỉ chạy trên máy chủ M1, máy khác ngủ yên (chống chạy đôi sau khi chép máy).
# 06/12/2026 16h (thầy chốt): 4 chương trình Trợ lý dời sang MÁY LÀM VIỆC (M3) — chạy qua chi-may-lam-viec.sh, máy M1 cũ ngủ yên. Hoá đơn (bao-dong, quet-dan*) vẫn chi-may-chu.sh = chỉ máy M1.
# Log: copilot/data-private/tu-chay/<tên>.log
set -u
NODE="$HOME/.local/node/bin/node"
GOC="$(cd "$(dirname "$0")/../.." && pwd)"            # thư mục copilot
LOG="$GOC/data-private/tu-chay"; NOI="$HOME/Library/LaunchAgents"; U="gui/$(id -u)"
TEN_HET="may-chu quet-nhac quet-bao-luu web"
nhan() { echo "com.kimlanmusic.tro-ly.$1"; }
lenh() { case "$1" in
  may-chu) echo "server/server.mjs" ;;
  quet-nhac) echo "scripts/ho-so/nhac-tra-bai.mjs|--lap" ;;
  quet-bao-luu) echo "scripts/ho-so/quet-de-xuat-bao-luu.mjs|--lap" ;;
  web) echo "scripts/tu-chay/web-ho-so.mjs" ;;
  *) echo "" ;; esac; }
kiem() { [ -n "$(lenh "${1:-}")" ] || { echo "Tên phải là một trong: $TEN_HET"; exit 2; }; }

viet() { # ghi file cấu hình launchd cho $1
  local t="$1" l; l="$(nhan "$t")"; local a=""; IFS='|' read -ra P <<< "$(lenh "$t")"
  for x in "${P[@]}"; do a="$a    <string>$x</string>
"; done
  mkdir -p "$LOG" "$NOI"
  cat > "$NOI/$l.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- Trợ lý sửa bài / Hồ sơ học viên: "$t" tự chạy cùng máy Mac. Cài 02/12/2026 (thầy duyệt). Không gửi tin, không đổi tag.
     Quản lý bằng: copilot/scripts/tu-chay/tu-chay.sh xem | lai $t | go $t -->
<plist version="1.0">
<dict>
  <key>Label</key><string>$l</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>$HOME/.local/bin/chi-may-lam-viec.sh</string>
    <string>$NODE</string>
$a  </array>
  <key>WorkingDirectory</key><string>$GOC</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>15</integer>
  <key>ProcessType</key><string>Background</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>$HOME/.local/node/bin:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    <key>PYTHONDONTWRITEBYTECODE</key><string>1</string>
    <key>LANG</key><string>en_US.UTF-8</string>
  </dict>
  <key>StandardOutPath</key><string>$LOG/$t.log</string>
  <key>StandardErrorPath</key><string>$LOG/$t.log</string>
</dict>
</plist>
EOF
}
dang() { launchctl print "$U/$(nhan "$1")" 2>/dev/null | awk -F' = ' '/^\tstate|^\tpid|^\truns|last exit code/ {gsub(/^\t/,"",$1); printf "%s=%s  ", $1, $2}'; }

case "${1:-xem}" in
  xem) for t in $TEN_HET; do s="$(dang "$t")"; printf "%-13s %s\n" "$t" "${s:-chưa cài tự chạy}"; done ;;
  cai) kiem "${2:-}"; viet "$2"; launchctl bootout "$U/$(nhan "$2")" 2>/dev/null; sleep 1
       launchctl bootstrap "$U" "$NOI/$(nhan "$2").plist" && echo "đã cài và bật $2" ;;
  lai) kiem "${2:-}"; launchctl kickstart -k "$U/$(nhan "$2")" && echo "đã khởi động lại $2" ;;
  go)  kiem "${2:-}"; launchctl bootout "$U/$(nhan "$2")" 2>/dev/null; rm -f "$NOI/$(nhan "$2").plist"; echo "đã tắt và gỡ $2" ;;
  *) sed -n 2,16p "$0" ;;
esac
