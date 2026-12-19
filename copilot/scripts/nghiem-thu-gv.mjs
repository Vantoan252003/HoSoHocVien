// 19/12 thầy: thư nghiệm thu gửi GV mỗi ngày. "khoan đụng phần này, biết có func và build code cho func hoạt động là dc.
// Còn nội dung tờ phiếu thì chờ bên Dũng đưa .md rõ hơn về khâu chấm". BÍ THƯ chốt 19/12:
//   - đọc thư mục data-private/so-cai-dung/, lấy sổ cái mới nhất (SO_CAI_FINAL_WU_dd-mm-yyyy.xlsx); không nối Gmail;
//   - launchd chạy 10:00, chạy lại 12:00 và 15:00, nhưng chỉ dựng lại khi tệp đổi (Dũng có hôm gửi bản ĐÍNH CHÍNH);
//   - dựng thư cho từng GV có ca (dòng WU_5_CA có giờ ca > 0), ghi data-private/nghiem-thu-gv/<yyyy-mm-dd>/<mã GV>.html;
//   - công tắc gửi TẮT (data-private/nghiem-thu-gv/cau-hinh.json, thiếu tệp = tắt). Chưa có đường gửi.
// Luật: chỉ chép chữ sổ cái ghi. Không tính, sửa, suy WU hay Đạt/Không đạt (chỉ đếm số dòng).
// Tên GV không nằm trong mã: bảng nối tên sổ cái ↔ mã nhân sự ở data-private/nghiem-thu-gv/bang-ten-gv.json.
// Phần nội dung thư là hàm dungThu: sau này thay theo .md QAQC của Dũng, không đụng phần chạy.
//
// Dùng: node scripts/nghiem-thu-gv.mjs            lấy sổ cái mới nhất, dựng nếu tệp đổi
//       node scripts/nghiem-thu-gv.mjs --ep       dựng lại dù tệp không đổi
//       node scripts/nghiem-thu-gv.mjs --tep <x>  dựng từ một tệp cụ thể
import crypto from "node:crypto";
import fs from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const GOC = join(dirname(fileURLToPath(import.meta.url)), "..");
export const MAC_DINH = {
  thuMuc: join(GOC, "data-private", "so-cai-dung"),
  ra: join(GOC, "data-private", "nghiem-thu-gv"),
};
const CA = ["Sáng", "Trưa", "Chiều", "Tối", "Khuya"];
const TEN_TEP = /^SO_CAI_FINAL_WU_(\d{2})-(\d{2})-(\d{4})\.xlsx$/;

// ---------- Đọc .xlsx (zip + XML), không cần thư viện ----------
function moZip(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error("Không phải tệp .xlsx");
  const n = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const tep = new Map();
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("Tệp .xlsx hỏng");
    const kieu = buf.readUInt16LE(p + 10), nen = buf.readUInt32LE(p + 20);
    const lt = buf.readUInt16LE(p + 28), lx = buf.readUInt16LE(p + 30), lc = buf.readUInt16LE(p + 32);
    const dau = buf.readUInt32LE(p + 42), ten = buf.toString("utf8", p + 46, p + 46 + lt);
    tep.set(ten, { kieu, nen, dau });
    p += 46 + lt + lx + lc;
  }
  return (ten) => {
    const t = tep.get(ten);
    if (!t) return null;
    const bd = t.dau + 30 + buf.readUInt16LE(t.dau + 26) + buf.readUInt16LE(t.dau + 28);
    const raw = buf.subarray(bd, bd + t.nen);
    return (t.kieu === 8 ? zlib.inflateRawSync(raw) : raw).toString("utf8");
  };
}
// XML coi CR LF / CR trần là một lần xuống dòng (\n); &#13; viết bằng mã thì giữ.
const boMa = (s) => s.replace(/\r\n?/g, "\n").replace(/&(#x?[0-9a-f]+|lt|gt|quot|apos|amp);/gi, (_, k) => {
  const m = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" }[k.toLowerCase()];
  if (m) return m;
  return String.fromCodePoint(k[1].toLowerCase() === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
});
const chuT = (xml) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => boMa(m[1])).join("");
const cot = (ref) => [...ref.match(/^[A-Z]+/)[0]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

/** { tên sheet: [[giá trị ô…] theo dòng] }. Ô công thức không lưu sẵn kết quả ⇒ null (không tự tính). */
export function docXlsx(duongDan) {
  const doc = moZip(fs.readFileSync(duongDan));
  const ss = [...(doc("xl/sharedStrings.xml") || "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => chuT(m[1]));
  const rels = new Map([...doc("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b([^>]*)\/?>/g)].map((m) => [
    m[1].match(/Id="([^"]+)"/)[1], m[1].match(/Target="([^"]+)"/)[1]]));
  const ra = {};
  for (const m of doc("xl/workbook.xml").matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const ten = boMa(m[1].match(/name="([^"]*)"/)[1]), rid = m[1].match(/r:id="([^"]+)"/)[1];
    let dich = rels.get(rid).replace(/^\//, "");
    if (!dich.startsWith("xl/")) dich = "xl/" + dich;
    const dong = [];
    for (const r of (doc(dich) || "").matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const o = [];
      for (const c of (r[1] || "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = c[1].match(/r="([A-Z]+)\d+"/), kieu = (c[1].match(/t="([^"]+)"/) || [])[1], ben = c[2] || "";
        const v = (ben.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        let gt = null;
        if (kieu === "s" && v != null) gt = ss[Number(v)];
        else if (kieu === "inlineStr") gt = chuT(ben);
        else if (v != null) gt = boMa(v);
        o[ref ? cot(ref[1]) : o.length] = gt;
      }
      dong.push(Array.from(o, (x) => (x === undefined ? null : x)));
    }
    ra[ten] = dong;
  }
  return ra;
}

// ---------- Chọn sổ cái mới nhất ----------
export function soCaiMoiNhat(thuMuc) {
  if (!fs.existsSync(thuMuc)) return null;
  const ds = fs.readdirSync(thuMuc).map((t) => [t, t.match(TEN_TEP)]).filter(([, m]) => m)
    .map(([t, m]) => ({ tep: join(thuMuc, t), ngay: `${m[3]}-${m[2]}-${m[1]}` }));
  ds.sort((a, b) => (a.ngay < b.ngay ? 1 : a.ngay > b.ngay ? -1 : 0));
  return ds[0] || null;
}
const ngayTuTen = (tep) => { const m = basename(tep).match(TEN_TEP); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const bam = (tep) => crypto.createHash("sha256").update(fs.readFileSync(tep)).digest("hex");

// ---------- Tách dữ liệu một ngày ----------
const dauBang = (rows, oDau) => rows.findIndex((r) => r[0] === oDau);
export function tachNgay(so) {
  const wu = so.WU_5_CA || [], ct = so.SO_CAI_CHI_TIET || [];
  const i5 = dauBang(wu, "Ngày"), ic = dauBang(ct, "STT");
  if (i5 < 0 || ic < 0) throw new Error("Sổ cái thiếu sheet WU_5_CA hoặc SO_CAI_CHI_TIET");
  const h5 = wu[i5], hc = ct[ic];
  const chiTiet = ct.slice(ic + 1).filter((r) => r[0] != null && r[0] !== "");
  const gvs = [];
  for (const r of wu.slice(i5 + 1)) {
    if (!r[1] || !/\d{2}\/\d{2}\/\d{4}/.test(String(r[0] || ""))) continue;
    const gio = Object.fromEntries(CA.map((c) => [c, r[h5.indexOf("Giờ " + c.toLowerCase())]]));
    if (!CA.some((c) => Number(gio[c]) > 0)) continue; // chỉ GV có ca
    const wuCa = Object.fromEntries(CA.map((c) => [c, r[h5.indexOf("WU " + c.toLowerCase())]]));
    gvs.push({ ten: r[1], ngay: r[0], gio, wuCa, dong5: r, dong: chiTiet.filter((d) => d[2] === r[1]) });
  }
  return { h5, hc, gvs };
}

// ---------- Nội dung thư (tạm tối thiểu; thay theo .md QAQC của Dũng) ----------
const e = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export function dungThu({ gv, h5, hc, tenTep }) {
  const cac = CA.filter((c) => Number(gv.gio[c]) > 0 || gv.dong.some((d) => d[3] === c));
  const khac = [...new Set(gv.dong.map((d) => d[3]).filter((c) => !CA.includes(c)))];
  const chuaDat = gv.dong.filter((d) => d[7] === "Không đạt").length;
  const khoiCa = cac.map((c) => {
    const ps = gv.dong.filter((d) => d[3] === c), kd = ps.filter((d) => d[7] === "Không đạt").length;
    return `<li>Ca ${e(c)}: ${e(gv.gio[c] ?? 0)} giờ · WU ${e(gv.wuCa[c] ?? 0)} · ${ps.length} phiên${kd ? ` · ${kd} chưa đạt` : ""}</li>`;
  }).join("");
  const the = (d) => `<dl style="margin:0 0 8px;padding:6px 8px;border:1px solid #eee;border-radius:6px;font-size:12px">${
    hc.map((h, i) => `<dt style="color:#888">${e(h)}</dt><dd style="margin:0 0 3px;white-space:pre-wrap;word-break:break-word">${e(d[i])}</dd>`).join("")}</dl>`;
  const theWu = `<dl style="margin:0 0 8px;padding:6px 8px;border:1px solid #eee;border-radius:6px;font-size:12px">${
    h5.map((h, i) => `<dt style="color:#888">${e(h)}</dt><dd style="margin:0 0 3px">${
      gv.dong5[i] == null || gv.dong5[i] === "" ? "<i>(ô công thức, tệp không lưu sẵn số)</i>" : e(gv.dong5[i])}</dd>`).join("")}</dl>`;
  const phuLuc = [...cac, ...khac].map((c) => {
    const ps = gv.dong.filter((d) => d[3] === c);
    return ps.length ? `<h3 style="font-size:13px;margin:12px 0 4px">Ca ${e(c)}</h3>${ps.map(the).join("")}` : "";
  }).join("");
  return `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Nghiệm thu ${e(gv.ngay)} · ${e(gv.ten)}</title></head>
<body style="margin:0;font:15px/1.45 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1d1d1b">
<div style="max-width:560px;margin:0 auto;padding:16px 14px">
<h1 style="font-size:19px;margin:0">Nghiệm thu ngày ${e(gv.ngay)}</h1>
<p style="margin:2px 0 10px;color:#666">${e(gv.ten)} · ${gv.dong.length} phiên · ${chuaDat} chưa đạt</p>
<ul style="padding-left:18px;margin:0 0 10px">${khoiCa}</ul>
<p style="font-size:13px;color:#7a5b00;background:#fff8e1;padding:6px 8px;border-radius:6px">Phần nghiệm thu theo thành tố: chờ tài liệu khâu chấm của Dũng.</p>
<h2 style="font-size:15px;margin:18px 0 2px;border-top:3px double #bbb;padding-top:8px">Phụ lục · Trích sổ cái</h2>
<p style="font-size:11px;color:#777;margin:0 0 6px">Nguyên văn từ ${e(tenTep)}.</p>
<h3 style="font-size:13px;margin:8px 0 4px">WU_5_CA</h3>${theWu}
${phuLuc}
</div></body></html>`;
}

// ---------- Gửi: công tắc TẮT, chưa có đường gửi ----------
export function docCauHinh(ra) {
  try { return { gui: false, ...JSON.parse(fs.readFileSync(join(ra, "cau-hinh.json"), "utf8")) }; } catch { return { gui: false }; }
}
export function gui(thu, cauHinh) {
  if (cauHinh.gui !== true) return { gui: false, ly: "công tắc gửi tắt" };
  // Bật sau này: đi đường Apps Script thayminhpiano (như server/gui-thu.mjs), Gmail GV lấy từ nguồn thầy duyệt. Chưa nối.
  return { gui: false, ly: "chưa nối đường gửi" };
}

// ---------- Chạy ----------
function docBangTen(ra) {
  try { return JSON.parse(fs.readFileSync(join(ra, "bang-ten-gv.json"), "utf8")); } catch { return {}; }
}
const tenTepGv = (ten, bang) => bang[ten]?.id || "chua-noi-" + String(ten).normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function chay({ thuMuc = MAC_DINH.thuMuc, ra = MAC_DINH.ra, tep = null, ep = false, now = new Date() } = {}) {
  const chon = tep ? { tep, ngay: ngayTuTen(tep) } : soCaiMoiNhat(thuMuc);
  fs.mkdirSync(ra, { recursive: true });
  const nk = (o) => fs.appendFileSync(join(ra, "nhat-ky.jsonl"), JSON.stringify({ luc: now.toISOString(), ...o }) + "\n");
  if (!chon || !chon.ngay) { nk({ ket: "chưa có sổ cái" }); return { ket: "chưa có sổ cái" }; }
  const dau = bam(chon.tep), fTT = join(ra, "da-dung.json");
  let tt = {}; try { tt = JSON.parse(fs.readFileSync(fTT, "utf8")); } catch {}
  if (!ep && tt[chon.ngay]?.bam === dau) return { ket: "không có tệp mới", ngay: chon.ngay };
  const { h5, hc, gvs } = tachNgay(docXlsx(chon.tep));
  const bang = docBangTen(ra), cauHinh = docCauHinh(ra), thuMucNgay = join(ra, chon.ngay);
  fs.mkdirSync(thuMucNgay, { recursive: true });
  let chuaNoi = 0, daGui = 0;
  for (const gv of gvs) {
    if (!bang[gv.ten]) chuaNoi++;
    const html = dungThu({ gv, h5, hc, tenTep: basename(chon.tep) });
    fs.writeFileSync(join(thuMucNgay, tenTepGv(gv.ten, bang) + ".html"), html);
    if (gui(html, cauHinh).gui) daGui++;
  }
  tt[chon.ngay] = { bam: dau, tep: basename(chon.tep), luc: now.toISOString(), soThu: gvs.length };
  fs.writeFileSync(fTT, JSON.stringify(tt, null, 2));
  const ket = { ket: "đã dựng", ngay: chon.ngay, soThu: gvs.length, chuaNoiTen: chuaNoi, daGui, guiBat: cauHinh.gui === true };
  nk(ket);
  return ket;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const a = process.argv.slice(2), i = a.indexOf("--tep");
  try {
    const k = chay({ ep: a.includes("--ep"), tep: i >= 0 ? a[i + 1] : null });
    console.log(new Date().toISOString(), "nghiem-thu-gv:", JSON.stringify(k)); // chỉ số đếm, không tên
  } catch (err) { console.error(new Date().toISOString(), "nghiem-thu-gv lỗi:", err.message); process.exitCode = 1; }
}
