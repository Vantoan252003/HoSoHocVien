// Kiểm tra API key OpenAI: gọi AI 1 lần với một câu rất ngắn (chi phí dưới 0,01 xu Mỹ). Không in key.
// Chạy: npm run kiem-tra-ai
import { goiAI, env, AuthenticationError, PermissionDeniedError, RateLimitError, BadRequestError, NotFoundError, APIError } from "../lib/ai.mjs";

const key = env.OPENAI_API_KEY || "";
if (!key) { console.log("✗ Chưa có key: dán OPENAI_API_KEY vào bi-mat.local.env rồi lưu (Cmd+S)."); process.exit(1); }
if (!key.startsWith("sk-")) console.log("⚠ Key không bắt đầu bằng sk-, có thể dán thiếu hoặc thừa ký tự.");
if (/\s/.test(key)) console.log("⚠ Key có dấu cách bên trong, kiểm tra lại.");

try {
  const r = await goiAI("hoiNhanh", "Trả lời đúng một câu tiếng Việt, dưới 12 chữ: chào thầy giáo dạy piano.", { maxTokens: 400 });
  console.log(`✓ KEY HỢP LỆ, gọi AI thành công (kiểu API: ${r.kieuApi}${env.AI_BASE_URL ? ", qua bên trung gian" : ""})`);
  console.log(`  model: ${r.model} · đọc ${r.usage.input_tokens} token, viết ${r.usage.output_tokens} token · chi phí ≈ $${r.usd.toFixed(6)}`);
  console.log(`  AI trả lời: "${r.text}"`);
} catch (e) {
  if (e instanceof AuthenticationError) console.log("✗ Key bị từ chối (sai key hoặc key đã bị xoá). Tạo key mới và dán lại.");
  else if (e instanceof PermissionDeniedError) console.log("✗ Key không có quyền dùng model này. Kiểm tra Project/quyền của key trên trang OpenAI.");
  else if (e instanceof NotFoundError) console.log("✗ Không tìm thấy model trong cấu hình. Kiểm tra dòng AI_MODEL_… trong file.");
  else if (e instanceof RateLimitError) console.log("⚠ Bị giới hạn tốc độ hoặc tài khoản chưa nạp tiền (Billing). Kiểm tra số dư rồi thử lại.");
  else if (e instanceof BadRequestError) console.log(`✗ Yêu cầu bị từ chối: ${String(e.message).slice(0, 200)}`);
  else if (e instanceof APIError) console.log(`✗ Lỗi từ OpenAI (HTTP ${e.status}). Thử lại sau.`);
  else console.log(`✗ ${e.message}`);
  process.exit(1);
}
