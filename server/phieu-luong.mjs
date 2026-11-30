// 29/11 thầy: quản lý bấm "Mỗi GV 1 file" ở web Đăng ký ca → máy in phiếu lương của TỪNG GV ra 1 file PDF riêng, cất vào
// data-private/phieu-luong/<năm-tháng>/ rồi mở thư mục. Chỉ để quản lý lưu / đối chiếu, KHÔNG gửi cho ai (GV tự xuất phiếu của mình).
// Web gửi sẵn trang phiếu đã dựng (đúng số liệu trên máy quản lý, kể cả chỉnh tay chưa lên sheet); ở đây chỉ in bằng Chrome không giao diện,
// giống hệt bấm In / Lưu PDF. Không gọi AI, không đụng Pancake, không ghi sheet.
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const GOC = fileURLToPath(new URL("../data-private/phieu-luong/", import.meta.url));
const CHROME = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium"].find((p) => existsSync(p));
const khongDau = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^A-Za-z0-9 _-]/g, "").replace(/\s+/g, " ").trim();
const chay = (f, a, ms) => new Promise((ok) => execFile(f, a, { timeout: ms }, (e) => ok(!e)));

export async function inPhieuLuong(b, log = () => {}) {
  if (!CHROME) return { loi: "Máy này chưa có Google Chrome để in PDF." };
  const thang = String(b?.thang || ""), ds = Array.isArray(b?.ds) ? b.ds : [];
  if (!/^\d{4}-\d{2}$/.test(thang)) return { loi: "Thiếu tháng của phiếu." };
  if (!ds.length || ds.length > 60) return { loi: "Danh sách phiếu không hợp lệ." };
  for (const x of ds) if (typeof x?.ten !== "string" || !khongDau(x.ten) || typeof x?.html !== "string" || x.html.length > 600e3 || !x.html.includes('class="phieu"')) return { loi: "Có phiếu không hợp lệ." };
  const [nam, th] = thang.split("-"), thuMuc = join(GOC, thang), tam = join(GOC, ".tam-" + Date.now());
  mkdirSync(thuMuc, { recursive: true }); mkdirSync(tam, { recursive: true });
  const ra = [], loi = [];
  try {
    const viec = ds.map((x, i) => async () => {
      const ten = `Phieu luong ${khongDau(x.ten)} Thang ${+th} ${nam}.pdf`, html = join(tam, i + ".html"), pdf = join(thuMuc, ten);
      writeFileSync(html, x.html);
      const ok = await chay(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${join(tam, "u" + i)}`,
        "--virtual-time-budget=6000", "--no-pdf-header-footer", `--print-to-pdf=${pdf}`, "file://" + html], 90e3);
      if (ok && existsSync(pdf) && statSync(pdf).size > 1000) ra.push(ten); else loi.push(x.ten);
    });
    for (let i = 0; i < viec.length; i += 3) await Promise.all(viec.slice(i, i + 3).map((f) => f())); // 3 phiếu một lượt
  } finally { rmSync(tam, { recursive: true, force: true }); }
  log(`phiếu lương ${thang}: in ${ra.length}/${ds.length} file${loi.length ? `, lỗi ${loi.length}` : ""}`);
  if (ra.length && b.moThuMuc !== false) execFile("open", [thuMuc], () => {});
  return { thuMuc: `copilot/data-private/phieu-luong/${thang}`, so: ra.length, files: ra.sort(), loi };
}
