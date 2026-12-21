#!/bin/zsh
# 06/12/2026: MỘT ĐÊM của thợ quét trên M1 (launchd mở lúc ~00:50; việc dựng launchd là bước P1 do chat "MAC-M1 · THỢ QUÉT" làm, cần thầy duyệt).
#   1. mở gói mã + dữ liệu mới nhất từ iCloud (lỗi thì vẫn quét bằng bản đang có)
#   2. thợ quét: quét đêm trong khung QUET_DEM_TU–QUET_DEM_DEN, viết báo cáo, tự thoát
#   3. gói kết quả + báo cáo lên iCloud cho M3 nhận
# Dùng: chay-dem.sh [tham số cho tho-quet.mjs, vd --thu --toi-da 3]
# Chạy trong thư mục copilot RIÊNG của thợ quét (không phải bản copilot đang chạy hoá đơn / quyền video trên M1).
set -u
NODE="${NODE:-$HOME/.local/node/bin/node}"
GOC="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$GOC" || exit 1
mkdir -p data-private/tho-quet
echo "===== $(date '+%d/%m %H:%M:%S') thợ quét: bắt đầu đêm ====="
"$NODE" scripts/tho-quet/lenh.mjs mo-goi || echo "(mở gói có lỗi — quét bằng bản đang có)"
"$NODE" server/tho-quet.mjs "$@"
"$NODE" scripts/tho-quet/lenh.mjs goi-ket-qua
echo "===== $(date '+%d/%m %H:%M:%S') thợ quét: hết đêm ====="
