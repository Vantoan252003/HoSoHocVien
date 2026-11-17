// Thử máy chủ trên 1 hội thoại thật gần nhất. CHỈ in cấu trúc (có/không, số lượng, thời gian, chi phí), KHÔNG in nội dung học viên.
import { readFileSync } from "node:fs";
const H = { "X-Tro-Ly": "1", "content-type": "application/json" };
const B = "http://127.0.0.1:8787";
const convs = JSON.parse(readFileSync(new URL("../data-private/dem-founder/hoi-thoai.json", import.meta.url), "utf8")).filter((c) => c.type === "INBOX" && (c.message_count ?? 0) > 40);
const id = convs[Number(process.argv[2] ?? 0)].id;
const t = async (p, body) => { const t0 = Date.now(); const r = await fetch(B + p, { method: body ? "POST" : "GET", headers: H, body: body ? JSON.stringify(body) : undefined }); return { j: await r.json(), s: ((Date.now() - t0) / 1000).toFixed(1), code: r.status }; };

console.log("sức khoẻ:", (await t("/api/suc-khoe")).j);
const a = await t(`/api/hoi-thoai/${encodeURIComponent(id)}/the`);
if (a.j.loi) { console.log("✗ thẻ:", a.j.loi); process.exit(1); }
const c = a.j.card;
console.log(`✓ thẻ bối cảnh: ${a.s}s · ${a.j.soTin} tin · ${a.j.ai?.model} · $${a.j.ai?.usd?.toFixed(5)}`);
console.log("  có xưng hô:", !!c.xung_ho?.cap, "| tệp:", c.xung_ho?.tep, "| có bài đang tập:", !!c.dang_tap?.bai, "| số phiên:", c.dang_tap?.so_phien,
  "| có lần trước:", !!c.lan_truoc, "| số lỗi cũ:", (c.loi_cu || []).length, "| có Cần lưu ý:", !!c.can_luu_y, "| cảnh báo lặp:", !!c.canh_bao_lap,
  "| phân loại:", c.phien_moi?.tac_vu, "| số câu gốc kèm:", Object.keys(a.j.nguon || {}).length);
const a2 = await t(`/api/hoi-thoai/${encodeURIComponent(id)}/the`);
console.log(`✓ mở lại lần 2: ${a2.s}s (lấy từ bộ nhớ: ${!!a2.j.tuBoNho})`);
const q = await t(`/api/hoi-thoai/${encodeURIComponent(id)}/hoi`, { cauHoi: "Học viên đã bảo lưu mấy lần?" });
console.log(`✓ hỏi nhanh: ${q.s}s · có trả lời: ${!!q.j.traLoi} · số câu gốc: ${Object.keys(q.j.nguon || {}).length}${q.j.loi ? " · lỗi: " + q.j.loi : ""}`);
const form = { tacVu: "Sửa bài", flow: 1, khen: "Giữ nhịp đều hơn lần trước", loiMoi: "", canTap: "Tập chậm đoạn tiếp theo, đếm to từng phách", extra: "", ghiChu: "", hen: 3,
  loiCu: (c.loi_cu || []).map((e) => ({ ten: e.ten, trangThai: "Vẫn còn" })) };
const v = await t(`/api/hoi-thoai/${encodeURIComponent(id)}/viet`, { form });
console.log(`✓ viết nháp: ${v.s}s · ${v.j.bubbles?.length ?? 0} bong bóng · kiểm tra: ${(v.j.kiemTra || []).map(([ok, x]) => (ok ? "✓" : "✗") + x).join(" | ")}${v.j.loi ? " · lỗi: " + v.j.loi : ""}`);
