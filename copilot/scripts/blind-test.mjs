// BLIND TEST Framework Chemistry (đợt 1, 19/11/2026). Mọi dữ liệu ở data-private/chemistry-nhan/blind/ (không commit).
//   node scripts/blind-test.mjs chon        → bốc 38 học viên (25 ngẫu nhiên + 8 ngẫu nhiên từ danh sách nghi đỏ + 5 gán lại), xáo trộn
//   node scripts/blind-test.mjs chuan-bi    → đọc ĐỦ lịch sử + quét CẦN LƯU Ý cho từng người (có gọi AI, trần 1 USD/học viên/ngày)
//   node scripts/blind-test.mjs du-doan     → chấm bản CODE theo Framework v0.4, KHOÁ kết quả (sha256 + thời điểm)
//   node scripts/blind-test.mjs cham        → (sau khi founder gán xong) đối chiếu
// Founder KHÔNG mở các file *-nhom.json, *-du-doan-*.json cho tới khi gán xong.
import fs from "node:fs";
import { join } from "node:path";
import { createHash, randomInt } from "node:crypto";
import { theoHoiThoai } from "../lib/ai.mjs";
import { layTinNhan } from "../server/pancake.mjs";
import { tachPhien } from "../server/prompts.mjs";
import { capNhatLichSuCu, quetLuuY, choNen, docKho, docLuuY, ngayTheoNguon } from "../server/lich-su-cu.mjs";

const DOT = "dot-1";
const KHO = "data-private/chemistry-nhan";
const BL = join(KHO, "blind"); fs.mkdirSync(join(BL, DOT), { recursive: true });
const NHOM = join(BL, `${DOT}-nhom.json`), DU_DOAN = join(BL, `${DOT}-du-doan-code.json`), KHOA = join(BL, `${DOT}-khoa.txt`);
const lenh = process.argv[2];
const tron = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = randomInt(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const daGan = fs.readdirSync(KHO).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(join(KHO, f))));

if (lenh === "chon") {
  if (fs.existsSync(NHOM)) throw new Error("Đợt này đã bốc rồi, không bốc lại (giữ tính ngẫu nhiên).");
  const ten = new Map();
  for (const f of ["data-private/doi-chieu/pancake-14-11-lui.json", "data-private/doi-chieu/pancake-03-11-lui.json"].filter(fs.existsSync))
    for (const c of JSON.parse(fs.readFileSync(f)).hoiThoai) if (c.msgs.some((m) => m.vai === "hv" && m.clip)) ten.set(c.convId, c.ten);
  const daGanIds = new Set(daGan.map((x) => x.convId));
  const pool = [...ten.keys()].filter((id) => !daGanIds.has(id));
  // Danh sách nghi đỏ: lấy theo tên trong NGHI_DO.md (tên trùng nhiều người thì bỏ qua)
  const tenNghiDo = [...fs.readFileSync(join(KHO, "NGHI_DO.md"), "utf8").matchAll(/^\d+\. \[ \] \*\*(.+?)\*\*/gm)].map((m) => m[1]);
  const nghiDo = tenNghiDo.map((t) => { const ids = pool.filter((id) => ten.get(id) === t); return ids.length === 1 ? ids[0] : null; }).filter(Boolean);
  const ngauNhien = tron(pool).slice(0, 25);
  const nd = tron(nghiDo.filter((id) => !ngauNhien.includes(id))).slice(0, 8);
  const ganLai = tron(daGan.map((x) => x.convId)).slice(0, 5);
  const ids = tron([...ngauNhien, ...nd, ...ganLai]);
  fs.writeFileSync(NHOM, JSON.stringify({ dot: DOT, luc: new Date().toISOString(), ngauNhien, nghiDo: nd, ganLai }, null, 1));
  fs.writeFileSync(join(BL, "dang-chay.json"), JSON.stringify({ ten: DOT, ids, luc: new Date().toISOString() }, null, 1));
  const tenHV = async (id) => ten.get(id) || (await layTinNhan(id, 30)).meta.name || "(không rõ tên)";
  const L = [`# BLIND TEST ${DOT}: ${ids.length} học viên cần gán màu`, ``,
    `Claude đã bốc ngẫu nhiên và sẽ khoá dự đoán trước khi ông gán. Danh sách đã xáo trộn; ông không cần biết ai thuộc nhóm nào.`,
    `Cách làm: tìm tên trong Pancake → mở hội thoại → cuối tab Bối cảnh có ô **BLIND TEST ${DOT}** → bấm màu (ghi lý do ngắn nếu được). Người không đủ căn cứ thì bấm ⚪.`, ``];
  let i = 0; for (const id of ids) L.push(`${++i}. [ ] **${await tenHV(id)}**`);
  fs.writeFileSync(join(KHO, `BLIND_${DOT.toUpperCase().replace("-", "_")}.md`), L.join("\n"));
  console.log(`Đã bốc ${ids.length}: ${ngauNhien.length} ngẫu nhiên + ${nd.length} từ nghi đỏ (trong ${nghiDo.length} người khớp tên) + ${ganLai.length} gán lại.`);
}

const chiMot = process.argv.slice(3); // vd: node scripts/blind-test.mjs chuan-bi 62628 85875 …  (chạy bù theo đuôi mã)
const locIds = (ids) => (chiMot.length ? ids.filter((id) => chiMot.some((d) => id.endsWith(d))) : ids);
if (lenh === "chuan-bi") {
  const ids = locIds(JSON.parse(fs.readFileSync(join(BL, "dang-chay.json"))).ids);
  let i = 0;
  for (const id of ids) {
    i++;
    await theoHoiThoai(id, async () => {
      const log = (s) => console.log(`[${i}/${ids.length}] …${id.slice(-5)}: ${s}`);
      try {
        const { list, meta } = await layTinNhan(id, 240);
        let ls = await capNhatLichSuCu(id, list, { ghiChu: meta.ghiChu, log });
        if (ls.phamVi.dangDocCu) { await choNen(id); ls = await capNhatLichSuCu(id, list, { ghiChu: meta.ghiChu, log }); }
        const lu = await quetLuuY(id, list, ls.kho, { ghiChu: meta.ghiChu, log });
        log(`xong · ${list.length} tin gần · đã xem hết: ${ls.phamVi.daXemHet} · CẦN LƯU Ý ${(ls.kho?.suCo?.length ?? 0) + lu.ds.length} mục${lu.loi ? " · LỖI QUÉT" : ""}`);
      } catch (e) { log(`LỖI: ${String(e.message).slice(0, 120)}`); }
    });
  }
}

if (lenh === "du-doan" || lenh === "du-doan-bo-sung") {
  const boSung = lenh === "du-doan-bo-sung";
  const fDuDoan = boSung ? join(BL, `${DOT}-du-doan-code-bo-sung.json`) : DU_DOAN, fKhoa = boSung ? join(BL, `${DOT}-khoa-bo-sung.txt`) : KHOA;
  if (fs.existsSync(fKhoa)) throw new Error("Dự đoán đã khoá, không chấm lại.");
  if (boSung && !chiMot.length) throw new Error("Bản bổ sung phải ghi rõ danh sách học viên chạy bù.");
  const ids = locIds(JSON.parse(fs.readFileSync(join(BL, "dang-chay.json"))).ids);
  const LIKE = "369239263222822";
  const XANH = /haha|hihi|hehe|kkk|=\)\)|:\)\)|🤣|😂|😆|😝|😜|🤪|😁|❤|💕|💖|🥰|😍|💗|♥|(cảm ơn|cám ơn).{0,40}(nhiều|lắm|rất|quá|vô cùng|!{2,})/i;
  const CUOI = /haha|hihi|hehe|kkk|=\)\)|:\)\)|🤣|😂|😆|😝|😜|🤪|😁|lol/i, TIM = /❤|💕|💖|🥰|😍|💗|💓|♥/;
  const CAM_ON = /(cảm ơn|cám ơn|thank).{0,40}(nhiều|lắm|rất|quá|vô cùng|!{2,}|❤|🥰|😍)|(nhiều|lắm|rất|vô cùng).{0,20}(cảm ơn|cám ơn)/i;
  const HEP = /Phàn nàn dịch vụ|Thái độ bực bội|Dọa bỏ học/, VAN_HANH = /Chờ phản hồi lâu|Đòi quyền lợi/;
  const THAI_DO = /thất vọng|mất thời gian|hoàn (lại )?(phí|học phí|tiền)|dừng học|không uy tín|nghi ngờ|ghost|trap|bực|khó chịu|than |phàn nàn|không hài lòng|mỉa mai|lời lẽ|chưa thuyết phục|băn khoăn/i;
  const T = 2; // ngưỡng điểm xanh theo tin nhắn, dò trên bộ hiệu chuẩn 33 người (KHÔNG chỉnh trên bộ blind)
  const key = (s) => { const m = String(s).match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + m[2] + m[1] : null; };
  const ra = [];
  for (const id of ids) {
    const { list } = await layTinNhan(id, 240);
    const ds = list.map((m) => ({ ...m, t: m.utc }));
    const hv = ds.filter((m) => m.vai === "hv" && !m.clip), N = Math.max(1, hv.length);
    const diemTin = (hv.filter((m) => CUOI.test(m.text)).length + hv.filter((m) => CAM_ON.test(m.text)).length + hv.filter((m) => TIM.test(m.text)).length) / N * 100 + 2 * hv.filter((m) => m.sticker && !m.like).length / N * 100;
    const phien = tachPhien(ds);
    const phienXanh = [];
    for (const p of phien) { const c = p.gv.at(-1); let x = false;
      for (let i = c + 1; i < ds.length && !(ds[i].vai === "hv" && ds[i].clip); i++) if (ds[i].vai === "hv" && (XANH.test(ds[i].text) || (ds[i].sticker && !ds[i].like))) x = true;
      if (x) phienXanh.push(String(ds[p.gv[0]].utc).slice(0, 10).replace(/-/g, "")); }
    const tatCa = [...(docKho(id)?.suCo ?? []), ...(docLuuY(id)?.ds ?? [])].map(ngayTheoNguon);
    const suKien = tatCa.filter((x) => HEP.test(x.loai || "") || (VAN_HANH.test(x.loai || "") && THAI_DO.test(x.tom_tat || "")));
    const moc = suKien.map((x) => key(x.ngay)).filter(Boolean).sort().at(-1) ?? null;
    let mau, lyDo;
    if (!moc && phien.length < 2) { mau = "chua_ro"; lyDo = `chỉ ${phien.length} phiên, không có phàn nàn`; }
    else if (!moc) { mau = diemTin >= T ? "xanh" : "vang"; lyDo = `không phàn nàn; điểm xanh ${diemTin.toFixed(1)}`; }
    else {
      const sau = phienXanh.filter((d) => d > moc).sort();
      const dai = sau.length >= 3 && (Date.parse(sau.at(-1).replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3")) - Date.parse(sau[0].replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3"))) >= 28 * 864e5;
      mau = dai ? "xanh" : sau.length >= 2 ? (diemTin >= T ? "xanh" : "vang") : "do";
      lyDo = `phàn nàn gần nhất ${moc}; ${sau.length} phiên xanh sau đó; điểm xanh ${diemTin.toFixed(1)}`;
    }
    ra.push({ convId: id, mau, lyDo });
  }
  const noiDung = JSON.stringify({ dot: DOT, phienBan: "code-v0.4", boSung, luc: new Date().toISOString(), duDoan: ra }, null, 1);
  fs.writeFileSync(fDuDoan, noiDung);
  const sha = createHash("sha256").update(noiDung).digest("hex");
  fs.writeFileSync(fKhoa, `${DOT} · bản code-v0.4${boSung ? " · BỔ SUNG " + ra.length + " học viên (lần đầu thiếu dữ liệu do key AI hết hạn mức)" : ""} · khoá lúc ${new Date().toISOString()} · sha256 ${sha}\n`);
  const dem = {}; for (const x of ra) dem[x.mau] = (dem[x.mau] || 0) + 1;
  console.log(`ĐÃ KHOÁ ${ra.length} dự đoán · sha256 ${sha.slice(0, 16)}… · (phân bố không in ra để giữ mù cho founder)`);
}
