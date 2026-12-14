#!/bin/zsh
# KHO TIN CHUNG — CÀI TRÊN M1 (một lệnh, chạy lại bao nhiêu lần cũng được).
# Dùng:  zsh "$HOME/Library/Mobile Documents/com~apple~CloudDocs/doi-may/kho-tin/cai-dat-m1.sh"
# Làm: kiểm đúng máy M1 → mở gói mã mới nhất (kiểm mã băm) vào ~/kho-tin/copilot → kiểm chìa page lớn (chỉ xem CÓ/KHÔNG, không in)
#      → chạy bài kiểm → nạp launchd com.kimlanmusic.kho-tin (chạy 10 phút/lượt, bọc chi-may-chu.sh) → ghi tình trạng về iCloud.
# KHÔNG gửi tin, KHÔNG đổi gì trên Pancake, KHÔNG đụng hoá đơn / canh thư / Drive, KHÔNG xoá gì của việc khác.
set -u
NOI="$HOME/Library/Mobile Documents/com~apple~CloudDocs/doi-may/kho-tin"
GOC="$HOME/kho-tin/copilot"
NODE="$HOME/.local/node/bin/node"
NHAN="com.kimlanmusic.kho-tin"
TT="$NOI/M1-TINH-TRANG.md"
ghi() { print -r -- "$*"; print -r -- "- $(date '+%d/%m %H:%M') $*" >> "$TT"; }
mkdir -p "$NOI" "$GOC" "$HOME/kho-tin/log"
[ -f "$TT" ] || print "# Tình trạng kho tin trên M1 (máy tự ghi)\n" > "$TT"
print "\n## Cài lần $(date '+%d/%m/%Y %H:%M')" >> "$TT"

# 1. đúng máy
if [ "$("$HOME/.local/bin/chi-may-chu.sh" --kiem 2>/dev/null)" != "may-chu" ]; then ghi "DỪNG: máy này không phải M1"; exit 1; fi
[ -x "$NODE" ] || { ghi "DỪNG: không thấy node ở $NODE"; exit 1; }

# 2. mở gói mã mới nhất (kiểm mã băm; iCloud chưa tải xong thì tải rồi kiểm lại)
J=$(ls "$NOI"/ma/kho-tin-ma-*.json 2>/dev/null | sort | tail -1)
[ -n "$J" ] || { ghi "DỪNG: chưa có gói mã trong doi-may/kho-tin/ma/"; exit 1; }
TGZ="${J%.json}.tgz"; /usr/bin/brctl download "$TGZ" 2>/dev/null
CAN=$(/usr/bin/plutil -extract sha256 raw -o - "$J" 2>/dev/null || sed -n 's/.*"sha256":"\([0-9a-f]*\)".*/\1/p' "$J")
for i in 1 2 3 4 5 6; do CO=$(shasum -a 256 "$TGZ" 2>/dev/null | cut -d' ' -f1); [ "$CO" = "$CAN" ] && break; sleep 10; done
[ "$CO" = "$CAN" ] || { ghi "DỪNG: gói mã $(basename $TGZ) chưa tải xong (mã băm lệch), chạy lại sau ít phút"; exit 1; }
tar -xzf "$TGZ" -C "$GOC" || { ghi "DỪNG: giải nén lỗi"; exit 1; }
ghi "đã mở mã $(basename $TGZ) vào ~/kho-tin/copilot/kho-tin"

# 3. chìa page lớn (chỉ kiểm có hay không, không in)
BM="$HOME/Documents/VIBECODE TEAM SB/bi-mat.local.env"
if [ -f "$BM" ] && grep -q '^PANCAKE_PAGE_LON_ID=.\+' "$BM" && grep -q '^PANCAKE_PAGE_LON_TOKEN=.\+' "$BM"; then ghi "chìa page lớn: CÓ"
else ghi "DỪNG: bi-mat.local.env của M1 thiếu chìa page lớn — thầy chép tay (không qua iCloud)"; exit 1; fi
grep -q '^PANCAKE_PAGE_ZALO_TOKEN=.\+' "$BM" && ghi "chìa Zalo: CÓ" || ghi "chìa Zalo: KHÔNG (bỏ qua Zalo)"

# 4. bài kiểm (Pancake giả, thư mục tạm)
if (cd "$GOC" && "$NODE" --test kho-tin/tests/ > "$HOME/kho-tin/log/bai-kiem.log" 2>&1); then ghi "bài kiểm: ĐẠT ($(grep -c '^✔' "$HOME/kho-tin/log/bai-kiem.log") bài)"
else ghi "DỪNG: bài kiểm hỏng, xem ~/kho-tin/log/bai-kiem.log"; exit 1; fi

# 5. nạp launchd (thay bản cũ nếu có)
PL="$HOME/Library/LaunchAgents/$NHAN.plist"
sed "s#__HOME__#$HOME#g" "$GOC/kho-tin/launchd/$NHAN.M1.plist" > "$PL.tam" && /usr/bin/plutil -lint "$PL.tam" >/dev/null && mv "$PL.tam" "$PL" || { ghi "DỪNG: plist lỗi"; exit 1; }
launchctl bootout "gui/$(id -u)/$NHAN" 2>/dev/null
launchctl bootstrap "gui/$(id -u)" "$PL" && ghi "đã nạp launchd $NHAN (10 phút/lượt, log ~/kho-tin/log/kho-tin.log)" || { ghi "DỪNG: nạp launchd lỗi"; exit 1; }
sleep 20
ghi "dòng log đầu: $(tail -1 "$HOME/kho-tin/log/kho-tin.log" 2>/dev/null)"
ghi "XONG. M3 sẽ thấy nhịp tim ở doi-may/kho-tin/nhip-M1.json sau lượt đầu (≤ 15 phút)."
