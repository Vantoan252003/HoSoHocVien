// Lớp gọi AI dùng chung: OpenAI (GPT), Responses API. Đổi model / mức suy nghĩ trong bi-mat.local.env, không sửa code.
// Không bao giờ in API key. Có chặn chi tiêu theo ngày phía máy mình.
import OpenAI, { AuthenticationError, PermissionDeniedError, RateLimitError, BadRequestError, NotFoundError, APIError } from "openai";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const env = Object.fromEntries(
  readFileSync(join(ROOT, "bi-mat.local.env"), "utf8").split(/\r?\n/)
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
// Model lạ (không có trong bảng) tính theo giá ĐẮT NHẤT để chặn chi theo ngày không bị hở.
const GIA_KHONG_RO = { in: 10.00, cached: 1.00, out: 50.00 };
const VIEC = {
  tomTat: ["AI_MODEL_TOM_TAT", "AI_EFFORT_TOM_TAT"],
  hoiNhanh: ["AI_MODEL_HOI_NHANH", "AI_EFFORT_HOI_NHANH"],
  vietNhap: ["AI_MODEL_VIET_NHAP", "AI_EFFORT_VIET_NHAP"],
};

const SO_CHI = join(ROOT, "data-private", "chi-tieu-ai.json");
function chiHomNay() {
  const ngay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // ngày theo giờ VN
  const s = existsSync(SO_CHI) ? JSON.parse(readFileSync(SO_CHI, "utf8")) : {};
  return { ngay, s, usd: s[ngay]?.usd ?? 0 };
}
function ghiChi(usd, model) {
  mkdirSync(dirname(SO_CHI), { recursive: true });
  const { ngay, s } = chiHomNay();
  s[ngay] ??= { usd: 0, luot: 0, theoModel: {} };
  s[ngay].usd += usd; s[ngay].luot += 1;
  s[ngay].theoModel[model] = (s[ngay].theoModel[model] ?? 0) + usd;
  writeFileSync(SO_CHI, JSON.stringify(s, null, 2));
}

let client;
function getClient() {
  if (!env.OPENAI_API_KEY) throw Object.assign(new Error("Chưa dán OPENAI_API_KEY vào bi-mat.local.env"), { code: "thieu_key" });
  return (client ??= new OpenAI({ apiKey: env.OPENAI_API_KEY, ...(env.AI_BASE_URL ? { baseURL: env.AI_BASE_URL } : {}) }));
}

/** Gọi AI cho một việc ("tomTat" | "hoiNhanh" | "vietNhap"). Trả { text, model, usage, usd, catNgang }. */
export async function goiAI(viec, prompt, { maxTokens = 4000 } = {}) {
  const [kModel, kEffort] = VIEC[viec] ?? VIEC.hoiNhanh;
  const model = env[kModel] || "gpt-6-luna";
  const effort = env[kEffort] || "low";
  const gioiHan = Number(env.AI_GIOI_HAN_NGAY_USD || 2);
  const { usd: daChi } = chiHomNay();
  if (daChi >= gioiHan) throw Object.assign(new Error(`Đã chạm giới hạn chi hôm nay ($${daChi.toFixed(3)} / $${gioiHan})`), { code: "het_han_muc_ngay" });

  // Kiểu API: "responses" (chuẩn OpenAI mới) hoặc "chat" (Chat Completions, bên trung gian hay hỗ trợ). "auto" = thử responses trước.
  const kieu = (env.AI_API_KIEU || "auto").toLowerCase();
  let out;
  if (kieu === "responses" || kieu === "auto") {
    try { out = await quaResponses(model, prompt, maxTokens, effort); }
    catch (e) { if (kieu === "responses" || !(e instanceof NotFoundError || (e instanceof APIError && [404, 405, 501].includes(e.status)))) throw e; }
  }
  out ??= await quaChat(model, prompt, maxTokens, effort);

  const g = GIA[model] ?? GIA_KHONG_RO;
  const usd = ((out.inTok - out.cached) * g.in + out.cached * g.cached + out.outTok * g.out) / 1e6;
  ghiChi(usd, model);
  if (out.refused) throw Object.assign(new Error("AI từ chối yêu cầu này"), { code: "tu_choi" });
  return { text: out.text.trim(), model, usage: { input_tokens: out.inTok, output_tokens: out.outTok }, usd, catNgang: out.catNgang, kieuApi: out.kieu };
}

async function quaResponses(model, prompt, maxTokens, effort) {
  const res = await getClient().responses.create({ model, input: prompt, max_output_tokens: maxTokens, reasoning: { effort }, store: false });
  const u = res.usage ?? {};
  return {
    kieu: "responses", text: res.output_text ?? "", inTok: u.input_tokens ?? 0, outTok: u.output_tokens ?? 0,
    cached: u.input_tokens_details?.cached_tokens ?? 0, catNgang: res.status === "incomplete",
    refused: (res.output ?? []).some((o) => o.type === "message" && (o.content ?? []).some((c) => c.type === "refusal")),
  };
}

async function quaChat(model, prompt, maxTokens, effort) {
  const base = { model, messages: [{ role: "user", content: prompt }], max_completion_tokens: maxTokens };
  let res;
  try { res = await getClient().chat.completions.create({ ...base, reasoning_effort: effort }); }
  catch (e) { // bên trung gian / model cũ không nhận reasoning_effort → gọi lại không có nó
    if (!(e instanceof BadRequestError)) throw e;
    res = await getClient().chat.completions.create(base);
  }
  const c = res.choices?.[0]; const u = res.usage ?? {};
  return {
    kieu: "chat", text: c?.message?.content ?? "", inTok: u.prompt_tokens ?? 0, outTok: u.completion_tokens ?? 0,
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
