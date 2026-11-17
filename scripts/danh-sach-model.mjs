// Xem nơi cung cấp AI (OpenAI hoặc bên trung gian) cho dùng những model nào. Không tốn tiền, không in key.
// Chạy: npm run danh-sach-model
import { danhSachModel, env } from "../lib/ai.mjs";

try {
  const ids = await danhSachModel();
  const gpt = ids.filter((id) => /^(gpt|o\d)/i.test(id));
  console.log(`Nơi cung cấp: ${env.AI_BASE_URL ? "bên trung gian (" + new URL(env.AI_BASE_URL).host + ")" : "OpenAI trực tiếp"}`);
  console.log(`Tổng ${ids.length} model, trong đó ${gpt.length} model GPT:`);
  console.log("  " + (gpt.length ? gpt : ids).slice(0, 80).join(", "));
  for (const want of [env.AI_MODEL_TOM_TAT, env.AI_MODEL_HOI_NHANH, env.AI_MODEL_VIET_NHAP]) {
    if (want) console.log(`${ids.includes(want) ? "✓" : "✗"} ${want} ${ids.includes(want) ? "có" : "KHÔNG có"} trong danh sách`);
  }
} catch (e) {
  console.log(`✗ Không lấy được danh sách model (HTTP ${e.status ?? "?"}). ${e.status === 401 ? "Key bị từ chối: kiểm tra key và AI_BASE_URL." : String(e.message).slice(0, 160)}`);
  process.exit(1);
}
