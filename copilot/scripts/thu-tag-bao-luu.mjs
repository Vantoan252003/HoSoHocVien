// Chạy thử CHỈ ĐỌC: nếu bật ngay bây giờ thì máy gắn / gỡ tag Bảo lưu của mã nào. Không gọi lệnh đổi tag, không ghi tag-bao-luu.json.
// Dùng (trong thư mục copilot): node scripts/thu-tag-bao-luu.mjs
import { GAN_THAT, GO_THAT, xetTag } from "../server/tag-bao-luu.mjs";
const r = await xetTag(console.log, { thu: true });
if (r.thieu != null) { console.log("Pancake trả danh sách tag thiếu, chạy lại sau."); process.exit(1); }
console.log(`Công tắc: gắn ${GAN_THAT ? "BẬT" : "tắt"}, gỡ ${GO_THAT ? "BẬT" : "tắt"} · đọc web Hồ sơ: ${r.webLoi || "được"} · hồ sơ từ sheet ${r.sheetCu ? "CŨ quá 1 ngày" : "mới"} · ${r.mang} hội thoại đang mang tag`);
console.log("Sẽ gắn:", r.gan.join(", ") || "không ai"); console.log("Sẽ gỡ:", r.go.join(", ") || "không ai");
console.log("Ca cũ, chờ duyệt trong duyet.json:"); for (const x of r.ton) console.log(`  ${x.ma} ${x.viec === "gan" ? "gắn" : "gỡ"}: ${x.ly}`);
console.log("Cho người xem:"); for (const x of r.xem) console.log(`  ${x.ma}: ${x.ly}`);
console.log("Vừa gắn tay, chờ hồ sơ ghi kịp:", r.moiGan.map((x) => x.ma).join(", ") || "không ai");
