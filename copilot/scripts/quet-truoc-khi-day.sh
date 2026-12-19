#!/bin/bash
# Quét phần SẮP ĐẨY lên git trước mỗi lần đẩy (18/12 tối, thầy gật: kho git đang CÔNG KHAI).
# Tệp này nằm trong git nên KHÔNG chứa dữ liệu nào. Tên học viên đọc lúc chạy từ data-private trên máy.
#
# Quét các dòng THÊM MỚI trong phần sắp đẩy (so với nhánh trên origin), không quét lịch sử cũ. Tìm:
#   - số điện thoại Việt Nam;
#   - địa chỉ Gmail không thuộc danh sách giả đã biết;
#   - đường dẫn máy (thư mục người dùng trên Mac);
#   - tên học viên (họ tên từ 2 chữ trở lên, so với thẻ học viên trên máy).
# Chỉ in tệp:dòng và loại, không in số, thư hay tên. Thấy là thoát mã 1: KHÔNG đẩy.
#
# Dùng:  copilot/scripts/quet-truoc-khi-day.sh              phần đã commit, chưa đẩy (origin/<nhánh>..HEAD)
#        copilot/scripts/quet-truoc-khi-day.sh --ca-dang-sua cộng thêm phần đang sửa chưa commit (quét trước khi commit)
#        QUET_TU=origin/main copilot/scripts/quet-truoc-khi-day.sh   quét từ một mốc khác
# Bỏ qua một chỗ đã soát là giả hay không phải học viên: ghi "tệp:loại" hoặc một tên vào
#        copilot/data-private/quet-truoc-khi-day/bo-qua.txt   (nằm ngoài git)
set -u
KHO="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)" || exit 2
cd "$KHO" || exit 2
GOC_DU_LIEU="$KHO/copilot/data-private"
NHANH="$(git rev-parse --abbrev-ref HEAD)"
TREN="$(git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)"
[ -n "$TREN" ] || TREN="origin/$NHANH"
git rev-parse -q --verify "$TREN" >/dev/null || TREN="origin/main" # nhánh chưa có trên origin: so với main
TREN="${QUET_TU:-$TREN}" # muốn quét rộng hơn (vd QUET_TU=origin/main) thì đặt biến này
CA_DANG_SUA=0
[ "${1:-}" = "--ca-dang-sua" ] && CA_DANG_SUA=1

# 19/12 (BÍ THƯ gật): git không so được (mốc sai, kho hỏng) thì KHÔNG được báo "Sạch". Trước đây lỗi git bị nuốt trong ống
# nên lệnh vẫn in "Sạch" và thoát 0. Nay phần so ghi ra tệp tạm, so hỏng là thoát 2.
khong_quet() { echo "KHÔNG quét được: $1. KHÔNG đẩy." >&2; exit 2; }
TAM="$(mktemp)" || khong_quet "không tạo được tệp tạm"
trap 'rm -f "$TAM"' EXIT
git diff -U0 --no-color --no-ext-diff "$TREN..HEAD" > "$TAM" || khong_quet "git không so được $TREN..HEAD"
if [ "$CA_DANG_SUA" = 1 ]; then
  git diff -U0 --no-color --no-ext-diff HEAD >> "$TAM" || khong_quet "git không so được phần đang sửa"
  # tệp mới chưa theo dõi (trừ ban-goc/, không bao giờ commit); --no-index trả 1 khi hai bên khác nhau, đó không phải lỗi
  git ls-files --others --exclude-standard | grep -v '^ban-goc/' | while IFS= read -r f; do
    git diff -U0 --no-color --no-index /dev/null "$f"; [ $? -le 1 ] || exit 1
  done >> "$TAM" || khong_quet "git không so được tệp mới chưa theo dõi"
fi
python3 -I -c '
import json, os, re, sys, unicodedata

goc = sys.argv[1]
# Gmail giả đang dùng trong bài kiểm (không phải người thật) + địa chỉ công khai của trung tâm.
GIA = set("""mot hai ba bon moi khac x z c dh th hv hv.gia a.nguyen b.tran chung mon zalo.c nz cu abc.x
thayminhpiano ten""".split())  # ten@gmail.com: chữ gợi ý trong ô nhập Gmail (FormSua, ChuyenHoSo)

def chuan(s):
    return unicodedata.normalize("NFC", s).casefold()

ten = set()
try:
    the = json.load(open(os.path.join(goc, "ho-so-hoc-vien", "the-hoc-vien.json"), encoding="utf-8")).get("the", {})
    for v in the.values():
        t = chuan(str(v.get("fb") or "")).strip()
        t = re.sub(r"\s+", " ", t)
        if len(t.split(" ")) >= 2 and len(t) >= 6:
            ten.add(t)
except Exception as e:
    print("Không đọc được thẻ học viên trên máy (" + type(e).__name__ + "): CHƯA quét tên học viên.", file=sys.stderr)
    ten = None

bo_qua = set()
try:
    for d in open(os.path.join(goc, "quet-truoc-khi-day", "bo-qua.txt"), encoding="utf-8"):
        d = d.strip()
        if d and not d.startswith("#"):
            bo_qua.add(chuan(d))
except FileNotFoundError:
    pass
if ten is not None:
    ten -= bo_qua

SDT = re.compile(r"(?<![\w])(?:\+?84|0)[35789](?:[ .-]?\d){8}(?![\d])")
GMAIL = re.compile(r"([A-Za-z0-9._%+-]+)@gmail\.com", re.I)
MAY = re.compile(r"/" + "Users/")  # viết tách để chính tệp này không tự bị bắt
TU = re.compile(r"\w+(?:\s+\w+)+", re.U)

def so_gia(s):
    d = re.sub(r"\D", "", s)
    d = d[2:] if d.startswith("84") else d[1:]
    return len(set(d[1:])) <= 1 or d[1:] in ("12345678", "23456789", "87654321")

thay = []
tep, dong = None, 0
for l in sys.stdin.read().splitlines():
    if l.startswith("+++ "):
        tep = None if l[4:] == "/dev/null" else l[6:] if l.startswith("+++ b/") else l[4:]
        continue
    m = re.match(r"@@ -\S+ \+(\d+)", l)
    if m:
        dong = int(m.group(1))
        continue
    if tep is None or not l.startswith("+") or l.startswith("+++"):
        continue
    s = l[1:]
    loai = []
    if any(not so_gia(x) for x in SDT.findall(s)):
        loai.append("so-dien-thoai")
    if any(g.lower() not in GIA for g in GMAIL.findall(s)):
        loai.append("gmail")
    if MAY.search(s):
        loai.append("duong-dan-may")
    if ten:
        cs = chuan(s)
        if any(re.search(r"(?<!\w)" + re.escape(t) + r"(?!\w)", cs) for t in ten if t.split(" ")[-1] in cs):
            loai.append("ten-hoc-vien")
    for x in loai:
        if chuan(tep + ":" + x) not in bo_qua:
            thay.append(f"{tep}:{dong}  {x}")
    dong += 1

if thay:
    print("DỪNG, KHÔNG ĐẨY. Phần sắp đẩy có chỗ nghi dữ liệu thật (chỉ in tệp:dòng):")
    for x in thay:
        print("  " + x)
    sys.exit(1)
print("Sạch: không thấy số điện thoại, Gmail thật, đường dẫn máy" + ("" if ten is None else ", tên học viên") + " trong phần sắp đẩy.")
if ten is None:
    sys.exit(3)
' "$GOC_DU_LIEU" < "$TAM"
KQ=$?
echo "(phạm vi: $TREN..HEAD$([ "$CA_DANG_SUA" = 1 ] && echo " + phần đang sửa"))"
exit $KQ
