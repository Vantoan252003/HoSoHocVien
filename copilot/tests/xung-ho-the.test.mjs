// 13/12/2026 thầy: "cho nó tham chiếu 1 nguồn thôi". Thẻ GV, máy soạn câu, phiếu đánh giá theo chữ trong hồ sơ; trống thì như cũ. Dữ liệu GIẢ, không gọi Pancake hay AI.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { hopCat, homNay } from "./ho-tro/hop-cat.mjs";
import { goiCua, kiemTra, nhomGoi, promptViet, promptVietC, promptVietS, promptVietT } from "../server/prompts.mjs";
import { docKhoThat, ghepCauThat } from "../server/cau-that.mjs";
import { GOI_CUA } from "../server/ref-sua-bai.mjs";

const P_XH = "ho-so-hoc-vien/xung-ho.json", P_THE = "ho-so-hoc-vien/the-hoc-vien.json", C = "1_2";
const THE = () => ({ dang_tap: { bai: "Bài giả" }, xung_ho: { cap: "chị – thầy", tep: "Nữ già", can_cu: "máy đếm", nguon: ["m1"], tuCode: true } });
const moi = async () => {
  const H = hopCat(["server/xung-ho-the.mjs"]);
  H.ghi(P_THE, { conv: { [C]: ["A1"], "1_3": ["A5", "A6"], "1_4": ["A7 (12W)"] }, the: { A1: { cung: ["A2"] }, A2: { cung: ["A1"] }, A5: {}, A6: {}, "A7 (12W)": {} } });
  return { H, M: await H.nap("server/xung-ho-the.mjs") };
};

test("Hồ sơ có chữ thì thắng máy đếm; trống thì giữ nguyên như cũ; thẻ đưa vào không bị sửa", async () => {
  const { H, M } = await moi(); after(() => H.don());
  const t = THE();
  assert.equal(M.deXungHo(t, C), t); // chưa có bản chép xưng hô
  H.ghi(P_XH, { ds: { A1: "Bom" } });
  assert.deepEqual(M.deXungHo(t, C).xung_ho, { cap: "Bom – thầy", goi: "Bom", tuHoSo: true, tep: "", can_cu: "Chữ đã lưu trong hồ sơ học viên", nguon: [] });
  assert.equal(M.deXungHo(t, C).dang_tap.bai, "Bài giả"); assert.deepEqual(t, THE());
  H.ghi(P_XH, { ds: { A1: "chị Liên" } }); assert.equal(M.deXungHo(t, C).xung_ho.goi, "chị Liên"); // GV đổi trong hồ sơ ⇒ lần sau đổi theo
  H.ghi(P_XH, { ds: {} }); assert.equal(M.deXungHo(t, C), t);
  assert.equal(M.deXungHo(undefined, C), undefined); assert.equal(M.deXungHo(t, "9_9"), t);
});

test("Tra theo người: khoá khác của cùng học viên, mã có đuôi gói, mã tìm được trong ghi chú; hai người khác chữ ⇒ để máy đoán", async () => {
  const { H, M } = await moi(); after(() => H.don());
  H.ghi(P_XH, { ds: { A2: "sư cô", A5: "em", A6: "chị", A7: "bác", A9: "cha" } });
  assert.equal(M.xungTheoHoiThoai(C), "sư cô"); assert.equal(M.xungTheoHoiThoai("1_3"), null); assert.equal(M.xungTheoHoiThoai("1_4"), "bác");
  assert.equal(M.xungTheoHoiThoai("1_5"), null); H.ghi("ho-so-hoc-vien/noi-them.json", { "1_5": ["A9"] }); assert.equal(M.xungTheoHoiThoai("1_5"), "cha");
  assert.equal(M.xungTheoMa("A1"), "sư cô"); assert.equal(M.xungTheoMa("A404"), null);
});

test("Tệp không suy từ xưng hô: 'con' không thành trẻ em, chỉ giữ nhóm phụ huynh máy đã thấy", async () => {
  const { H, M } = await moi(); after(() => H.don());
  H.ghi(P_XH, { ds: { A1: "con" } });
  assert.equal(M.deXungHo(THE(), C).xung_ho.tep, "");
  assert.equal(M.deXungHo({ xung_ho: { cap: "mẹ – thầy · nói về “bé”", tep: "Trẻ em/Phụ huynh" } }, C).xung_ho.tep, "Trẻ em/Phụ huynh");
});

test("Thẻ trả về khung và lúc viết nháp đều đè", () => {
  // server.mjs mở cổng lúc nạp nên chỉ soát mã (cây này làm thẻ ngay trong server.mjs, không có lam-the.mjs)
  const s = fs.readFileSync(new URL("../server/server.mjs", import.meta.url), "utf8");
  const khung = s.slice(s.indexOf("function ganViTri("), s.indexOf("return { ...out, hieuChuan")), v = s.slice(s.indexOf("async function viet("), s.indexOf("async function vietC("));
  assert.match(khung, /deXungHo\(out\.card, convId\)/);
  assert.ok(v.indexOf("deXungHo(saved.card, convId)") > 0 && v.indexOf("deXungHo(saved.card, convId)") < v.indexOf("vietS(convId"));
});

test("Kiểm nháp: dò nguyên chữ trong hồ sơ, không cắt cụt; không có hồ sơ thì như cũ", () => {
  const dat = (cau, xh) => kiemTra([cau, "hẹn"], { xung_ho: xh }, 3)[0];
  assert.deepEqual(dat("chị Liên tập chậm nha", { cap: "chị Liên – thầy", goi: "chị Liên" }), [true, "Gọi đúng “chị Liên”"]);
  assert.equal(dat("chị tập chậm nha", { cap: "chị Liên – thầy", goi: "chị Liên" })[0], false);
  assert.equal(dat("Bom tập chậm nha", { cap: "Bom – thầy", goi: "Bom" })[0], true); assert.equal(dat("bomb tập", { goi: "Bom" })[0], false);
  assert.equal(dat("chào Sr. Maria", { goi: "Sr." })[0], true); assert.equal(dat("chào srx", { goi: "Sr." })[0], false);
  assert.deepEqual(dat("chị tập chậm nha", { cap: "chị – thầy" }), [true, "Gọi đúng “chị”"]);
});

test("Chọn ca mẫu: 'con' người lớn không rơi vào nhóm phụ huynh; 'chị', 'cô', 'chú' nhận đúng nhóm", () => {
  const ds = { "con – thầy": "chưa rõ", "chị Liên – thầy": "chị", "chị – thầy": "chị", "cô – thầy": "cô/chú", "chú – thầy": "cô/chú", "anh – thầy": "anh", "em – thầy": "em", "sư cô – thầy": "chưa rõ", "Bom – thầy": "chưa rõ",
    "mẹ – thầy · nói về “bé”": "phụ huynh / bé", "thầy – phụ huynh": "phụ huynh / bé", "thầy – em": "em", "chị Ba – thầy": "chị", "theo lịch sử": "chưa rõ", "": "chưa rõ" };
  for (const [c, x] of Object.entries(ds)) assert.equal(GOI_CUA(c), x, c);
  assert.equal(GOI_CUA("con – thầy", "Trẻ em/Phụ huynh"), "phụ huynh / bé");
});

test("Câu lệnh viết nháp: có hồ sơ thì không bảo gọi mẹ/ba theo lịch sử; trống thì chữ cũ", () => {
  const cu = { xung_ho: { cap: "mẹ – thầy", tep: "Trẻ em/Phụ huynh" } }, hs = { xung_ho: { cap: "chị – thầy", goi: "chị", tuHoSo: true, tep: "Trẻ em/Phụ huynh" } };
  for (const p of [promptViet, promptVietC]) {
    assert.match(p(cu, { hen: 3 }), /theo lịch sử, nói về "bé"/); assert.doesNotMatch(p(hs, { hen: 3 }), /theo lịch sử, nói về "bé"/);
    assert.match(p(hs, { hen: 3 }), /gọi người nhận đúng “chị” như hồ sơ/); assert.match(p(hs, { hen: 3 }), /chị – thầy/);
  }
});

// 14/12 thầy: phiếu theo khung hiện tại không có thư, không xưng hô
test("Phiếu đánh giá: đưa chữ hồ sơ vào câu lệnh và dòng 'Thầy gửi …'; trống thì AI theo cách GV gọi", { skip: "khung phiếu 14/12 không có thư" }, async () => {
  const T = homNay(), H = hopCat(["server/giong-sua-bai.txt", "server/xung-ho-the.mjs", "data/giao-trinh/nlcb-7.json"], {
    // bỏ đường Chrome thật: bài kiểm không in PDF, không mở trình duyệt
    "server/phieu-danh-gia.mjs": fs.readFileSync(new URL("../server/phieu-danh-gia.mjs", import.meta.url), "utf8").replace(/const CHROME = "[^"]+"/, 'const CHROME = "/khong/co"'),
    "lib/ai.mjs": "export const env = {}; export const goiAI = async (v, p) => { globalThis.__P = p; return { text: JSON.stringify({ xung: 'em', chuong: [], tieu_chi: [], loi_thay: 'Lời giả', chang_tiep: 'x' }), usd: 0, model: 'gia' }; };\n",
    "server/pancake.mjs": `export const layTinNhan = async () => ({ meta: {}, list: Array.from({ length: 5 }, (_, i) => ({ vai: 'gv', utc: new Date(Date.now() - (i + 2) * 864e5).toISOString().replace('Z', ''), text: 'Lời sửa giả số ' + i + ' tập chậm từng tay, đếm to theo phách rồi mới ghép hai tay lại nha' })) });\n`,
  });
  after(() => { H.don(); delete globalThis.__P; });
  const k = { sd: T - 60, ed: T + 1, goi: "20W", khoa: "NLCB GRADE 1", bl: [] };
  H.ghi(P_THE, { conv: {}, the: { A90001: k, A90002: k } }); H.ghi("ho-so-hoc-vien/noi-pancake.json", { A90001: { conv: "c1", page: "LON" }, A90002: { conv: "c2", page: "LON" } });
  H.ghi(P_XH, { ds: { A90001: "chị Liên" } });
  const M = await H.nap("server/phieu-danh-gia.mjs"), trang = [];
  for (const ma of ["A90001", "A90002"]) { const r = await M.taoPhieu({ ma, cho: true, ten: "Người giả" }); assert.ok(r.ok, r.loi); trang.push([globalThis.__P, r.file]); }
  assert.match(trang[0][0], /gọi học viên là “chị Liên”/); assert.match(trang[1][0], /đúng như GV vẫn gọi/); assert.match(trang[1][0], /"em\|bạn\|chị/);
  const html = (f) => { const tim = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? tim(d + "/" + x.name) : [d + "/" + x.name]); return fs.readFileSync(tim(H.goc).find((x) => x.endsWith(f + ".html")), "utf8"); };
  assert.match(html("A90001"), /Thầy gửi chị Liên/); assert.match(html("A90002"), /Thầy gửi em/);
});

test("Bản của Dũng: 'chị Liên' theo luật của chị, 'con' trong hồ sơ không bị coi là trẻ, 'Bom' không bị đoán tuổi", () => {
  const hs = (goi) => ({ xung_ho: { cap: `${goi} – thầy`, goi, tuHoSo: true, tep: "" } });
  assert.deepEqual(["chị Liên", "con", "Bom", "em"].map((x) => nhomGoi(hs(x))), ["chị", "", "bom", "em"]);
  assert.equal(nhomGoi({ xung_ho: { cap: "con – thầy" } }), "con"); // hồ sơ trống: như cũ
  assert.equal(goiCua({ xung_ho: { cap: "chị – thầy" } }), "chị");
  const loi = (cau, x) => kiemTra([cau, "hẹn"], hs(x), 3, { ban: "T" }).filter(([dat]) => !dat).map(([, t]) => t).join("|");
  assert.match(loi("chị Liên xem nha, em tập chậm", "chị Liên"), /Học viên gọi là “chị Liên”: nháp không được gọi “em”/);
  assert.match(loi("chị Liên tập nhaaaa", "chị Liên"), /không kéo dài chữ/);
  for (const f of [promptVietS, promptVietT]) assert.match(f(hs("chị Liên"), { kq: "con_loi", hen: 3 }, "nội dung giả", {}, {}), /chị Liên – thầy/);
  assert.match(promptVietT(hs("con"), { kq: "con_loi", hen: 3 }, "x", {}, {}), /KHÔNG dùng ở lượt này \(chưa chắc tuổi học viên\)/);
});

test("Câu thật của Dũng: {hv} thành nguyên chữ trong hồ sơ; hồ sơ trống thì như cũ", () => {
  const kho = docKhoThat("[mo]\nA1 | thầy xem bài của {hv} rồi nha\n[dat]\nD1 | bài này {hv} ổn rồi nè\n[hen.moi]\nH1 | hẹn {hv} {ngay} nha");
  const ghep = (o) => ghepCauThat({ kq: "qua_bai", hen: 3 }, { rnd: () => 0.9, kho, ...o }).bubbles.join(" ");
  assert.match(ghep({ cap: "Bom – thầy", goiHS: "Bom" }), /bài của Bom rồi/);
  assert.match(ghep({ cap: "em – thầy" }), /bài của em rồi/);
  assert.doesNotMatch(ghep({ cap: "theo lịch sử" }), /theo|\{hv\}/);
});
