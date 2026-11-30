// P1 Curriculum Context: tra VỊ TRÍ bài trong giáo trình bằng CODE, từ danh mục đã trích (data/giao-trinh/<bản>.json).
// AI chỉ đưa tên bài (card.dang_tap.bai). Grade/Chương/Bài học/Trang chỉ lấy từ danh mục, KHÔNG để AI đoán.
// Tên khớp nhiều mục (vd Sonatina ở tr.16, 39, 71) mà chat không có số trang/bài học để phân biệt ⇒ "nhieu", để thầy chọn.
// Bản giáo trình là dữ liệu: đổi sang bản khác = thêm file danh mục mới + đổi GIAO_TRINH_BAN, không sửa code.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "giao-trinh");
const cache = new Map();

export const boDau = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// Cách gọi tương đương của đội: "bài luyện…", "bài tập luyện…" = "BT luyện…"; "dấu móc đơn/đôi" = "nốt móc đơn/đôi".
const chuan = (s) => (" " + boDau(s) + " ").replace(/ (bai tap|bai) luyen /g, " bt luyen ").replace(/ dau moc (don|doi) /g, " not moc $1 ").trim();

/** Đọc danh mục một bản (vd "nlcb-7"), tính sẵn trang PDF và nhãn hiển thị. */
export function napDanhMuc(ban) {
  if (cache.has(ban)) return cache.get(ban);
  if (!/^[a-z0-9-]+$/.test(ban)) throw new Error("Tên bản giáo trình không hợp lệ");
  const raw = JSON.parse(readFileSync(join(DIR, ban + ".json"), "utf8"));
  // Bản lần 8 có 2 cuốn (Grade 1, Grade 2-3), mỗi cuốn đánh số trang riêng: mục có "sach" thì dùng độ lệch PDF của cuốn đó.
  const lechCua = (m) => (m.sach && raw.sach && raw.sach[m.sach] ? raw.sach[m.sach].lech_pdf : raw.lech_pdf);
  const muc = raw.muc.map((m) => {
    const pdf = (t) => { const l = lechCua(m).find((x) => t >= x.tu && t <= x.den); return l ? t + l.cong : null; };
    const bh = m.bai_hoc ? raw.bai_hoc[m.bai_hoc] : null;
    const ch = bh ? bh.chuong : null;
    const grade = m.grade ?? (ch ? raw.chuong[ch].grade : null);
    const loai = m.loai || "bai_tap";
    const tr = m.trang ? (m.trang[0] === m.trang[1] ? `Tr.${m.trang[0]}` : `Tr.${m.trang[0]}–${m.trang[1]}`) : null;
    const viTri = [grade ? `Grade ${grade}` : null, ch ? `Chương ${ch}` : null, bh ? `Bài học ${m.bai_hoc}` : loai === "tong_hop" ? "Luyện tập tổng hợp" : loai === "de_thi" ? "Đề thi" : null, tr].filter(Boolean).join(" · ");
    const trangPdf = m.trang ? [pdf(m.trang[0]), pdf(m.trang[1])] : null;
    return { ...m, loai, grade, chuong: ch, viTri, trangPdf,
      chiTiet: [raw.ten_ban + (m.sach && raw.sach?.[m.sach] ? " · " + raw.sach[m.sach].ten : ""), trangPdf ? `trang PDF ${trangPdf[0] === trangPdf[1] ? trangPdf[0] : trangPdf.join("–")}` : "không có trang trong sách", m.giam_tai ? "bài giảm tải" : null, m.ghi_chu || null].filter(Boolean).join(" · "),
      ten_bo: [...new Set([m.ten, ...(m.ten_khac || [])].map(chuan))] };
  });
  const out = { ...raw, muc, theoMa: new Map(muc.map((m) => [m.ma, m])) };
  cache.set(ban, out);
  return out;
}

const goiY = (text) => {
  const t = boDau(text);
  return {
    trang: [...t.matchAll(/\b(?:tr|trang)\s?(\d{1,3})\b/g)].map((x) => +x[1]),
    baiHoc: [...t.matchAll(/\bbai hoc\s?(\d{1,2})\b/g)].map((x) => +x[1]),
  };
};

/** Dò các tên bài trong một đoạn chữ. Trả về các NHÓM: mỗi nhóm là một chỗ khớp (có thể nhiều mục cùng tên). */
function doTen(dm, text) {
  const t = " " + chuan(text) + " ";
  const hits = [];
  for (const m of dm.muc) for (const n of m.ten_bo) {
    if (!n) continue;
    let i = t.indexOf(" " + n + " ");
    while (i >= 0) { hits.push({ m, a: i + 1, b: i + 1 + n.length }); i = t.indexOf(" " + n + " ", i + 1); }
  }
  // Bỏ chỗ khớp nằm gọn trong một chỗ khớp dài hơn ("berceuse" trong "petite berceuse").
  const giu = hits.filter((h) => !hits.some((k) => k.b - k.a > h.b - h.a && k.a <= h.a && k.b >= h.b));
  const nhom = new Map();
  for (const h of giu) { const k = h.a + ":" + h.b; if (!nhom.has(k)) nhom.set(k, { a: h.a, muc: new Map() }); nhom.get(k).muc.set(h.m.ma, h.m); }
  // Hai chỗ khớp chồng lấn nhau (không lồng) thì giữ chỗ đứng trước.
  const ds = [...nhom.values()].sort((x, y) => x.a - y.a);
  return ds.map((g) => [...g.muc.values()]);
}

function locGoiY(muc, gy) {
  let ds = muc;
  if (gy.trang.length) { const l = ds.filter((m) => m.trang && gy.trang.some((p) => p >= m.trang[0] && p <= m.trang[1])); if (l.length) ds = l; }
  if (gy.baiHoc.length && ds.length > 1) { const l = ds.filter((m) => gy.baiHoc.includes(m.bai_hoc)); if (l.length) ds = l; }
  return ds;
}

// Các trường rời (baiHoc, grade, chuong, loai, trang) để giao diện tự ghép tiêu đề "BÀI HỌC N: TÊN (Trang x)" + thẻ Grade/Chương.
const ketQuaRo = (m, tuThay = false) => ({ trangThai: "ro", ma: m.ma, ten: m.ten, viTri: m.viTri, chiTiet: m.chiTiet, tuThay,
  baiHoc: m.bai_hoc ?? null, grade: m.grade, chuong: m.chuong, loai: m.loai, trang: m.trang });

/**
 * Tra vị trí cho bài đang tập.
 * @param {string} bai  card.dang_tap.bai (AI đưa, có thể ghép nhiều bài bằng " + ")
 * @param {string} trang card.dang_tap.trang (chỉ dùng làm gợi ý phân biệt)
 * @param {{ma:string|null, baiLuc:string}|null} chon lựa chọn của thầy cho hội thoại này
 */
export function traViTri(ban, bai, trang, chon) {
  const dm = napDanhMuc(ban);
  const base = { ban, tenBan: dm.ten_ban, ketQua: [] };
  if (chon && chon.ban === ban && chon.baiLuc === String(bai || "")) {
    if (chon.ma === "ngoai") return { ...base, ngoai: true, tuThay: true };
    const m = dm.theoMa.get(chon.ma);
    if (m) return { ...base, ketQua: [ketQuaRo(m, true)], tuThay: true };
  }
  if (!bai) return base;
  const phan = String(bai).split(/\s\+\s/).slice(0, 3);
  const giGoiChung = goiY(trang || "");
  for (const p of phan) {
    const gy = goiY(p); gy.trang.push(...giGoiChung.trang); gy.baiHoc.push(...giGoiChung.baiHoc);
    const nhom = doTen(dm, p);
    if (!nhom.length) {
      // Chat chỉ nói "Bài học N" ⇒ trả vị trí của cả bài học (không đoán bài tập cụ thể).
      const so = gy.baiHoc[0];
      const bh = so && dm.bai_hoc[so];
      if (bh) {
        const con = dm.muc.filter((m) => m.bai_hoc === so && m.trang);
        const tu = Math.min(...con.map((m) => m.trang[0])), den = Math.max(...con.map((m) => m.trang[1]));
        const grade = dm.chuong[bh.chuong].grade;
        base.ketQua.push({ trangThai: "bai_hoc", soBaiHoc: so, baiHoc: so, tenBaiHoc: bh.ten, grade, chuong: bh.chuong, loai: "bai_hoc", trang: con.length ? [tu, den] : null, ten: `Bài học ${so}: ${bh.ten}`, viTri: [`Grade ${grade}`, `Chương ${bh.chuong}`, `Bài học ${so}`, con.length ? (tu === den ? `Tr.${tu}` : `Tr.${tu}–${den}`) : null].filter(Boolean).join(" · "),
          chiTiet: `${dm.ten_ban} · chat chỉ ghi số bài học, chưa rõ bài tập nào${bh.ghi_chu ? " · " + bh.ghi_chu : ""}` });
      }
      continue;
    }
    for (const muc of nhom) {
      const ds = locGoiY(muc, gy);
      if (ds.length === 1) base.ketQua.push(ketQuaRo(ds[0]));
      // Nhãn = đúng chữ trong thẻ (vd "BT LUYỆN DẤU THĂNG"), không lấy tên một mục cụ thể để khỏi hiểu nhầm là đã chốt.
      else base.ketQua.push({ trangThai: "nhieu", ten: p.split(/[:(,–]/)[0].trim().slice(0, 60), lua: ds.map((m) => ({ ma: m.ma, ten: m.ten, viTri: m.viTri })) });
    }
  }
  // Đã có bài tập cụ thể thuộc bài học N ⇒ bỏ dòng "cả bài học N" (thừa). Cùng một mục ⇒ hiện một lần. Tối đa 3 bài.
  const coBH = new Set(base.ketQua.filter((k) => k.ma).map((k) => dm.theoMa.get(k.ma)?.bai_hoc));
  base.ketQua = base.ketQua.filter((k) => !(k.trangThai === "bai_hoc" && coBH.has(k.soBaiHoc)));
  const thay = new Set();
  base.ketQua = base.ketQua.filter((k) => { const key = k.ma || k.ten; if (thay.has(key)) return false; thay.add(key); return true; }).slice(0, 3);
  return base;
}

/** Danh sách để thầy chọn tay, nhóm theo Grade/Chương. */
export function danhSachChon(ban) {
  const dm = napDanhMuc(ban);
  const nhom = new Map();
  for (const m of dm.muc) {
    const k = m.chuong ? `Grade ${m.grade} · Chương ${m.chuong}: ${dm.chuong[m.chuong].ten}` : m.loai === "tong_hop" ? `Grade ${m.grade} · Luyện tập tổng hợp` : `Grade ${m.grade} · Đề thi`;
    if (!nhom.has(k)) nhom.set(k, []);
    nhom.get(k).push({ ma: m.ma, nhan: `${m.bai_hoc ? `B${m.bai_hoc} · ` : ""}${m.trang ? (m.trang[0] === m.trang[1] ? `Tr.${m.trang[0]}` : `Tr.${m.trang[0]}–${m.trang[1]}`) : "—"} · ${m.ten}` });
  }
  return { ban, tenBan: dm.ten_ban, nhom: [...nhom].map(([nhan, muc]) => ({ nhan, muc })) };
}
