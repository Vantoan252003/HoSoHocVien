// Lớp gọi AI dùng chung: OpenAI (GPT), Responses API. Đổi model / mức suy nghĩ trong bi-mat.local.env, không sửa code.
// Không bao giờ in API key. Có chặn chi tiêu theo ngày phía máy mình.
import OpenAI, { AuthenticationError, PermissionDeniedError, RateLimitError, BadRequestError, NotFoundError, APIError, APIConnectionTimeoutError } from "openai";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// File bí mật: tìm trong copilot/ trước, không có thì tìm ở thư mục cha (để ngoài repo git cho an toàn).
const FILE_BI_MAT = [join(ROOT, "bi-mat.local.env"), join(ROOT, "..", "bi-mat.local.env")].find((p) => existsSync(p));
if (!FILE_BI_MAT) throw new Error("Không thấy bi-mat.local.env (trong copilot/ hoặc thư mục cha)");
export const env = Object.fromEntries(
  readFileSync(FILE_BI_MAT, "utf8").split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);

// Giá USD / 1 triệu token, bảng giá chính thức OpenAI (developers.openai.com/api/docs/pricing), tra 17/11/2026.
const GIA = {
  "gpt-6-luna": { in: 0.10, cached: 0.01, out: 0.50 },
  "gpt-5.6-luna": { in: 0.20, cached: 0.02, out: 1.20 },
  "gpt-6.1-terra": { in: 1.00, cached: 0.05, out: 5.00 },
  "gpt-5.6-terra": { in: 2.00, cached: 0.20, out: 12.00 },
  "gpt-6.1-sol": { in: 2.00, cached: 0.10, out: 10.00 },
  "gpt-6-sol": { in: 2.00, cached: 0.20, out: 10.00 },
  "gpt-5.6-sol": { in: 4.00, cached: 0.40, out: 20.00 },
  "gpt-6-astra": { in: 10.00, cached: 1.00, out: 50.00 },
  "gpt-5-nano": { in: 0.05, cached: 0.005, out: 0.40 },
  "gpt-5-mini": { in: 0.25, cached: 0.025, out: 2.00 },
};
// 19/11: có bên trung gian đặt tên model kèm tiền tố (vd "nghi/gpt-6.1-sol") ⇒ bỏ tiền tố khi tra giá.
const boTienTo = (m) => String(m || "").replace(/^.*\//, "");
const giaCua = (m) => GIA[boTienTo(m)] ?? GIA[Object.keys(GIA).find((k) => boTienTo(m).startsWith(k))];
// Model lạ (không có trong bảng) tính theo giá ĐẮT NHẤT để chặn chi theo ngày không bị hở.
const GIA_KHONG_RO = { in: 10.00, cached: 1.00, out: 50.00 };
const VIEC = {
  tomTat: ["AI_MODEL_TOM_TAT", "AI_EFFORT_TOM_TAT"],
  hoiNhanh: ["AI_MODEL_HOI_NHANH", "AI_EFFORT_HOI_NHANH"],
  vietNhap: ["AI_MODEL_VIET_NHAP", "AI_EFFORT_VIET_NHAP"],
  // 19/11: tóm phần lịch sử CŨ (ngoài khung đọc chi tiết) thành danh sách sự cố. Chưa cấu hình riêng thì dùng model của tóm tắt.
  lichSuCu: ["AI_MODEL_LICH_SU_CU", "AI_EFFORT_LICH_SU_CU", "AI_MODEL_TOM_TAT", "AI_EFFORT_TOM_TAT"],
};

// Model mặc định khi bi-mat.local.env không ghi riêng (điền ở bước chốt cách 4).
const MAC_DINH = {};

const SO_CHI = join(ROOT, "data-private", "chi-tieu-ai.json");
function chiHomNay() {
  const ngay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // ngày theo giờ VN
  const s = existsSync(SO_CHI) ? JSON.parse(readFileSync(SO_CHI, "utf8")) : {};
  return { ngay, s, usd: s[ngay]?.usd ?? 0 };
}
/** 21/11: số tiền AI đã chi hôm nay (giờ VN), cho bộ chuẩn bị sẵn thẻ biết khi nào phải dừng. */
export const daChiHomNay = () => chiHomNay().usd;
function ghiChi(usd, model, convId) {
  mkdirSync(dirname(SO_CHI), { recursive: true });
  const { ngay, s } = chiHomNay();
  s[ngay] ??= { usd: 0, luot: 0, theoModel: {} };
  s[ngay].usd += usd; s[ngay].luot += 1;
  s[ngay].theoModel[model] = (s[ngay].theoModel[model] ?? 0) + usd;
  if (convId) { s[ngay].theoHoiThoai ??= {}; s[ngay].theoHoiThoai[convId] = (s[ngay].theoHoiThoai[convId] ?? 0) + usd; }
  writeFileSync(SO_CHI, JSON.stringify(s, null, 2));
}

// 19/11 (cách 6): trần chi theo TỪNG HỌC VIÊN mỗi ngày, để một học viên chat rất dài không ăn hết hạn mức của cả team.
// Mã hội thoại được gắn tự động cho mọi lượt gọi AI trong cùng yêu cầu (kể cả việc chạy nền) qua AsyncLocalStorage.
const ngCanh = new AsyncLocalStorage();
export const theoHoiThoai = (convId, fn) => ngCanh.run({ convId }, fn);
// Mặc định 1 USD/học viên/ngày: đủ để đọc ĐẦY ĐỦ phần chat cũ (không sót) cho học viên tới khoảng 2.500 tin; chỉ học viên cực dài mới phải đọc chọn lọc.
export const tranHoiThoai = () => Number(env.AI_GIOI_HAN_HOI_THOAI_NGAY_USD || 1);
/** Số tiền còn được tiêu hôm nay cho hội thoại đang xử lý (Infinity nếu không gắn hội thoại). */
export function conLaiHoiThoai() {
  const convId = ngCanh.getStore()?.convId; if (!convId) return Infinity;
  const { ngay, s } = chiHomNay();
  return tranHoiThoai() - (s[ngay]?.theoHoiThoai?.[convId] ?? 0);
}
/** Ước tiền một lượt gọi theo giá model cấu hình cho việc đó (≈ 3 ký tự / token). */
export function uocTinhUsd(viec, soKyTuVao, tokenRa = 1500) {
  const [kModel, , kModelDuPhong] = VIEC[viec] ?? VIEC.hoiNhanh;
  const g = giaCua(env[kModel] || env[kModelDuPhong] || MAC_DINH[viec] || "gpt-6-luna") ?? GIA_KHONG_RO;
  return (soKyTuVao / 3) * g.in / 1e6 + tokenRa * g.out / 1e6;
}

let client;
function getClient() {
  if (!env.OPENAI_API_KEY) throw Object.assign(new Error("Chưa dán OPENAI_API_KEY vào bi-mat.local.env"), { code: "thieu_key" });
  // v0.3: chờ tối đa AI_CHO_TOI_DA_GIAY (mặc định 45 giây), thử lại 1 lần. Mặc định của thư viện là 10 phút × 3 lần ⇒ khung treo rất lâu khi bên bán chậm.
  return (client ??= new OpenAI({ apiKey: env.OPENAI_API_KEY, ...(env.AI_BASE_URL ? { baseURL: env.AI_BASE_URL } : {}),
    timeout: Number(env.AI_CHO_TOI_DA_GIAY || 45) * 1000, maxRetries: 1 }));
}

/** Gọi AI cho một việc ("tomTat" | "hoiNhanh" | "vietNhap"). Trả { text, model, modelThat, usage, usd, catNgang }. */
export async function goiAI(viec, prompt, { maxTokens = 4000, model: modelEp, choGiay } = {}) {
  const [kModel, kEffort, kModelDuPhong, kEffortDuPhong] = VIEC[viec] ?? VIEC.hoiNhanh;
  const model = modelEp || env[kModel] || env[kModelDuPhong] || MAC_DINH[viec] || "gpt-6-luna";
  const effort = env[kEffort] || env[kEffortDuPhong] || "low";
  const convId = ngCanh.getStore()?.convId;
  if (convId && conLaiHoiThoai() <= 0) throw Object.assign(new Error(`Học viên này đã dùng hết hạn mức AI hôm nay ($${tranHoiThoai()}). Mở lại ngày mai, hoặc quản lý nâng AI_GIOI_HAN_HOI_THOAI_NGAY_USD.`), { code: "het_han_muc_hoi_thoai" });
  const gioiHan = Number(env.AI_GIOI_HAN_NGAY_USD || 2);
  const { usd: daChi } = chiHomNay();
  if (daChi >= gioiHan) throw Object.assign(new Error(`Đã chạm giới hạn chi hôm nay ($${daChi.toFixed(3)} / $${gioiHan})`), { code: "het_han_muc_ngay" });

  // Kiểu API: "responses" (chuẩn OpenAI mới) hoặc "chat" (Chat Completions, bên trung gian hay hỗ trợ). "auto" = thử responses trước.
  const kieu = (env.AI_API_KIEU || "auto").toLowerCase();
  // 20/11: việc chạy NỀN (đọc lại chat cũ rất dài) được chờ lâu hơn khung đang mở (ca một học viên: 2 × 45 giây vẫn hỏng).
  const tuyChon = choGiay ? { timeout: choGiay * 1000 } : undefined;
  let out;
  try {
  if (kieu === "responses" || kieu === "auto") {
    try { out = await quaResponses(model, prompt, maxTokens, effort, tuyChon); }
    catch (e) { if (kieu === "responses" || !(e instanceof NotFoundError || (e instanceof APIError && [404, 405, 501].includes(e.status)))) throw e; }
  }
  out ??= await quaChat(model, prompt, maxTokens, effort, tuyChon);
  } catch (e) {
    if (e instanceof APIConnectionTimeoutError) throw Object.assign(new Error(`AI bên bán phản hồi quá chậm (đã chờ 2 lần × ${choGiay || Number(env.AI_CHO_TOI_DA_GIAY || 45)} giây). Thử lại sau ít phút.`), { code: "ai_cham" });
    throw e;
  }

  // v0.2: bên trung gian báo số token không đáng tin (có lúc 1 token cho cả trang chữ) ⇒ tính tiền theo số LỚN HƠN
  // giữa số báo về và số ước (≈ 3 ký tự tiếng Việt / token), để chặn chi theo ngày không bị hở.
  const inTok = Math.max(out.inTok, Math.ceil(prompt.length / 3));
  const outTok = Math.max(out.outTok, Math.ceil(out.text.length / 3));
  const cached = Math.min(out.cached, inTok);
  // Bên trung gian có lúc chạy model khác model mình yêu cầu (đo 18/11: hỏi luna, 3/5 lượt báo chạy gpt-5.6-terra) ⇒ tính theo giá CAO HƠN.
  const gYeuCau = giaCua(model) ?? GIA_KHONG_RO;
  const gChay = out.modelThat ? (giaCua(out.modelThat) ?? GIA_KHONG_RO) : gYeuCau;
  const g = gChay.out > gYeuCau.out ? gChay : gYeuCau;
  const usd = ((inTok - cached) * g.in + cached * g.cached + outTok * g.out) / 1e6;
  ghiChi(usd, model, convId);
  if (out.refused) throw Object.assign(new Error("AI từ chối yêu cầu này"), { code: "tu_choi" });
  // model = model mình YÊU CẦU; modelThat = model nơi cung cấp báo đã chạy (để đối chiếu bên trung gian có tráo model không).
  return { text: out.text.trim(), model, modelThat: out.modelThat || null, usage: { input_tokens: out.inTok, output_tokens: out.outTok, uoc_vao: inTok, uoc_ra: outTok }, usd, catNgang: out.catNgang, kieuApi: out.kieu };
}

async function quaResponses(model, prompt, maxTokens, effort, tuyChon) {
  const res = await getClient().responses.create({ model, input: prompt, max_output_tokens: maxTokens, reasoning: { effort }, store: false }, tuyChon);
  const u = res.usage ?? {};
  return {
    kieu: "responses", modelThat: res.model, text: res.output_text ?? "", inTok: u.input_tokens ?? 0, outTok: u.output_tokens ?? 0,
    cached: u.input_tokens_details?.cached_tokens ?? 0, catNgang: res.status === "incomplete",
    refused: (res.output ?? []).some((o) => o.type === "message" && (o.content ?? []).some((c) => c.type === "refusal")),
  };
}

async function quaChat(model, prompt, maxTokens, effort, tuyChon) {
  const base = { model, messages: [{ role: "user", content: prompt }], max_completion_tokens: maxTokens };
  let res;
  try { res = await getClient().chat.completions.create({ ...base, reasoning_effort: effort }, tuyChon); }
  catch (e) { // bên trung gian / model cũ không nhận reasoning_effort → gọi lại không có nó
    if (!(e instanceof BadRequestError)) throw e;
    res = await getClient().chat.completions.create(base, tuyChon);
  }
  const c = res.choices?.[0]; const u = res.usage ?? {};
  return {
    kieu: "chat", modelThat: res.model, text: c?.message?.content ?? "", inTok: u.prompt_tokens ?? 0, outTok: u.completion_tokens ?? 0,
    cached: u.prompt_tokens_details?.cached_tokens ?? 0, catNgang: c?.finish_reason === "length", refused: !!c?.message?.refusal,
  };
}

/** Danh sách model mà nơi cung cấp (OpenAI hoặc bên trung gian) cho dùng. */
export async function danhSachModel() {
  const ids = [];
  for await (const m of getClient().models.list()) ids.push(m.id);
  return ids.sort();
}

export { AuthenticationError, PermissionDeniedError, RateLimitError, BadRequestError, NotFoundError, APIError };
