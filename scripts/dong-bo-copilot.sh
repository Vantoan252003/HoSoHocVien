#!/bin/zsh
# Chép những gì vừa sửa ở thư mục tiện ích Trợ lý đang chạy (VIBECODE TEAM SB/copilot) vào kho này (thư mục copilot/).
#   ./scripts/dong-bo-copilot.sh
# Thư mục đang chạy vẫn là nơi sửa và chạy thật (Chrome nạp tiện ích từ đó, máy chủ Trợ lý chạy từ đó, dữ liệu thật ở data-private/ bên đó).
# Lệnh này: chụp lại bản đang chạy thành một mốc ở bên đó (bỏ qua data-private/, file bí mật — theo .gitignore bên đó),
# rồi kéo mốc đó vào kho, giữ nguyên lịch sử. Không đụng dữ liệu thật, không đẩy lên GitHub.
set -e
NGUON="${COPILOT_DIR:-$HOME/Documents/VIBECODE TEAM SB/copilot}"
NHANH="${COPILOT_NHANH:-v0.2-sua-mem}"
GOC="$(cd "$(dirname "$0")/.." && pwd)"
[[ -d "$NGUON/.git" ]] || { echo "✗ Không thấy $NGUON"; exit 1; }
cd "$NGUON"
[[ "$(git branch --show-current)" == "$NHANH" ]] || { echo "✗ Bên copilot đang ở nhánh khác $NHANH"; exit 1; }
git add -A
if ! git diff --cached --quiet; then
  git commit -q -m "Chụp lại bản đang chạy $(date '+%d/%m/%Y %H:%M')"
  echo "• Đã chụp mốc mới bên copilot."
fi
cd "$GOC"
[[ -z "$(git status --porcelain copilot)" ]] || { echo "✗ Thư mục copilot/ trong kho đang có chỗ sửa chưa lưu"; exit 1; }
git subtree pull -q --prefix=copilot "$NGUON" "$NHANH" -m "Đồng bộ tiện ích Trợ lý từ bản đang chạy"
echo "• Kho đã có bản mới nhất của tiện ích."
