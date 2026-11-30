# Làm file Excel xuất hoá đơn từ JSON của quet-ck.mjs. Dùng: python3 lam-excel.py <vào.json> <ra.xlsx>
import json, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

d = json.load(open(sys.argv[1], encoding="utf-8"))
KH = "GH khóa Piano 24W"
wb = Workbook(); ws = wb.active; ws.title = d["ngay"]
ws.append([f"DANH SÁCH XUẤT HOÁ ĐƠN — chuyển khoản vào TK Công ty TNHH Giáo dục Kim Lân Music (ACB 1778888888) — {d['tu']} đến {d['den']}"])
ws.merge_cells("A1:F1"); ws["A1"].font = Font(bold=True, size=12)
ws.append(["TÊN HỌC VIÊN", "SĐT", "KHOÁ HỌC", "TỔNG GIÁ TRỊ GIAO DỊCH", "NGÀY + GIỜ GIAO DỊCH THÀNH CÔNG", "GHI CHÚ"])
for c in ws[2]:
    c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F4E78")
    c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
thin = Side(style="thin", color="999999"); red = PatternFill("solid", fgColor="FFC7CE"); vang = PatternFill("solid", fgColor="FFF2CC")
xanh = [r for r in d["dong"] if not r["do"]]; do = [r for r in d["dong"] if r["do"]]
for r in xanh + do:
    ws.append([r["ten"], r["sdt"], r.get("khoa") or KH, r["tien"], r["luc"], r["ghiChu"]])
    row = ws[ws.max_row]; row[3].number_format = '#,##0" đ"'
    for c in row:
        c.border = Border(top=thin, bottom=thin, left=thin, right=thin); c.alignment = Alignment(vertical="top", wrap_text=True)
        if r["do"]: c.fill = red; c.font = Font(color="9C0006", bold=(c.column == 1))
        elif r.get("vang"): c.fill = vang
ws.append([])
ws.append([f"Tổng {len(xanh)} giao dịch tiền đã về TK công ty (xuất hoá đơn):", None, None, f"=SUM(D3:D{2 + len(xanh)})" if xanh else 0])
ws[ws.max_row][3].number_format = '#,##0" đ"'; ws[ws.max_row][0].font = Font(bold=True)
if do:
    ws.append([f"{len(do)} dòng tô đỏ: cần kế toán/sales xem thủ công trước khi xuất."]); ws[ws.max_row][0].font = Font(italic=True, color="9C0006")
for x in d.get("luuY", []):
    ws.append(["⚠️ " + x]); ws[ws.max_row][0].font = Font(bold=True, color="9C0006")
if d.get("chamTran"):
    ws.append(["Lưu ý: số hội thoại chạm trần quét, có thể sót ca — báo lại để quét bù."]); ws[ws.max_row][0].font = Font(italic=True, color="9C0006")
for col, w in zip("ABCDEF", [24, 24, 20, 22, 30, 70]): ws.column_dimensions[col].width = w
ws.freeze_panes = "A3"
wb.save(sys.argv[2])
