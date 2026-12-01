# Đổi file .xlsx báo cáo sang .xls (Excel 97-2003) để gửi qua Pancake/Zalo.
# Lý do: Pancake luôn đổi tên file gửi đi thành "document.xls"; gửi đúng định dạng .xls thì Excel mở không cảnh báo.
# Dùng: PYTHONPATH=py python3 doi-xls.py <vào.xlsx> <ra.xls>
import sys
from openpyxl import load_workbook
import xlwt

src = load_workbook(sys.argv[1]); ws = src.active
out = xlwt.Workbook(encoding="utf-8"); sh = out.add_sheet(ws.title[:31])
xlwt.add_palette_colour("do_nhat", 0x21); out.set_colour_RGB(0x21, 0xFF, 0xC7, 0xCE)
xlwt.add_palette_colour("xanh_dam", 0x22); out.set_colour_RGB(0x22, 0x1F, 0x4E, 0x78)
xlwt.add_palette_colour("do_dam", 0x23); out.set_colour_RGB(0x23, 0x9C, 0x00, 0x06)
xlwt.add_palette_colour("vang", 0x24); out.set_colour_RGB(0x24, 0xFF, 0xF2, 0xCC)
cache = {}

def kieu(c):
    nen = (c.fill.fgColor.rgb or "")[-6:].upper() if c.fill and c.fill.fill_type == "solid" else ""
    chu = (c.font.color.rgb or "")[-6:].upper() if c.font and c.font.color and isinstance(c.font.color.rgb, str) else ""
    k = (nen, chu, bool(c.font.bold), bool(c.font.italic), c.number_format, bool(c.border.top.style))
    if k in cache: return cache[k]
    s = xlwt.XFStyle(); f = xlwt.Font(); f.name = "Arial"; f.bold, f.italic = k[2], k[3]
    if chu == "FFFFFF": f.colour_index = xlwt.Style.colour_map["white"]
    elif chu == "9C0006": f.colour_index = xlwt.Style.colour_map["do_dam"]
    s.font = f
    mau = {"FFC7CE": "do_nhat", "1F4E78": "xanh_dam", "FFF2CC": "vang"}.get(nen)
    if mau:
        p = xlwt.Pattern(); p.pattern = xlwt.Pattern.SOLID_PATTERN
        p.pattern_fore_colour = xlwt.Style.colour_map[mau]; s.pattern = p
    if k[5]:
        b = xlwt.Borders(); b.top = b.bottom = b.left = b.right = xlwt.Borders.THIN; s.borders = b
    a = xlwt.Alignment(); a.wrap = 1; a.vert = xlwt.Alignment.VERT_TOP; s.alignment = a
    if "#,##0" in (c.number_format or ""): s.num_format_str = '#,##0" đ"'
    cache[k] = s; return s

mer = {str(m).split(":")[0]: m for m in ws.merged_cells.ranges}
for row in ws.iter_rows():
    for c in row:
        if c.value is None and not (c.fill and c.fill.fill_type == "solid"): continue
        r, col = c.row - 1, c.column - 1; v = c.value; s = kieu(c)
        if isinstance(v, str) and v.startswith("="): v = xlwt.Formula(v[1:])
        if c.coordinate in mer:
            m = mer[c.coordinate]; sh.write_merge(m.min_row - 1, m.max_row - 1, m.min_col - 1, m.max_col - 1, v, s)
        elif any(c.coordinate != k and c.coordinate in m for k, m in mer.items()): continue
        else: sh.write(r, col, v, s)
for ch, d in ws.column_dimensions.items():
    if d.width: sh.col(ord(ch) - 65).width = int(d.width * 256)
sh.set_panes_frozen(True); sh.set_horz_split_pos(2)
out.save(sys.argv[2])
