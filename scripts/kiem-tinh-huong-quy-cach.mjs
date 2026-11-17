// Chạy bộ phân loại (AI thật + luật code) trên các tình huống của Quy cách phân loại case V1.0, mục VIII,
// dựng thành đoạn chat GIẢ (không dùng dữ liệu học viên thật), rồi so với đáp án của Quy cách.
// Chạy: node scripts/kiem-tinh-huong-quy-cach.mjs   (tốn khoảng $0,02 mỗi tình huống)
// Không kiểm 02, 13, 14, 16: cần biết phiên cũ đã đóng / ai gây lỗi / có bàn giao Sales — việc của Audit, không phải của bộ phân loại.
import { goiAI } from "../lib/ai.mjs";
import { promptThe, docJSON, xuLyPhien } from "../server/prompts.mjs";

let n = 0;
const m = (vai, text, clip = false, t = "17/11/2026 20:00") => ({ id: "x" + ++n, t, vai, nguoi: vai === "gv" ? "Thầy" : "HV", clip, anh: false, sticker: false, text });
const DANG_HOC = [m("gv", "thầy hẹn em thứ 5 gửi bài để thầy xem tiến độ nhé", false, "14/11/2026 21:00")];

const CA = [
  ["01 Hai clip gửi cùng lượt", ["SUA_BAI"], [...DANG_HOC, m("hv", "", true), m("hv", "", true)]],
  ["03 Sửa bài + xin video mẫu (Gallery) cho lỗi đang sửa", ["SUA_BAI"], [...DANG_HOC, m("hv", "", true), m("hv", "đoạn ô 5 em hay vấp, thầy có video mẫu đoạn này không ạ")]],
  ["04 Sửa bài + hỏi về lỗi trong chính video", ["SUA_BAI"], [...DANG_HOC, m("hv", "", true), m("hv", "chỗ ô 7 em nhấn pedal như vậy đúng chưa thầy")]],
  ["05 Sửa bài + hỏi chọn đàn điện ngoài bài", ["SUA_BAI", "GD_XLVD:GIAI_DAP"], [...DANG_HOC, m("hv", "", true), m("hv", "à thầy ơi em định mua đàn điện tầm 10 triệu, nên chọn loại nào ạ")]],
  ["06 Xin bảo lưu kèm chuyện buồn", ["BAO_LUU"], [...DANG_HOC, m("hv", "thầy ơi bố em vừa mất, em buồn quá không tập nổi, em xin dừng học 2 tuần được không ạ")]],
  ["07 Tâm sự xong, thầy đề nghị bảo lưu, HV đồng ý", ["BAO_LUU"], [...DANG_HOC,
    m("hv", "dạo này em nản lắm thầy ạ, công việc áp lực, về nhà không còn sức ngồi đàn", false, "16/11/2026 22:00"),
    m("gv", "thầy hiểu mà em, ai cũng có giai đoạn mệt như vậy, em đừng tự trách mình nhé", false, "16/11/2026 22:10"),
    m("gv", "hay em bảo lưu 2 tuần nghỉ ngơi cho khoẻ rồi quay lại nhé?", false, "16/11/2026 22:11"),
    m("hv", "dạ vâng ạ, thầy bảo lưu giúp em 2 tuần nhé", false, "17/11/2026 08:00")]],
  ["08 Hỏi dấu chấm dôi", ["GD_XLVD:GIAI_DAP"], [...DANG_HOC, m("hv", "thầy ơi dấu chấm dôi là gì ạ, em đọc sách không hiểu")]],
  ["09 Hỏi Chủ nhật có trả bài không", ["RAU_RIA"], [...DANG_HOC, m("hv", "thầy ơi Chủ nhật em gửi bài được không ạ")]],
  ["10 Mới đóng phí, cần bàn giao tài liệu khoá", ["GUI_TL"], [m("gv", "Thầy tổng học phí cho mình là 3tr100 nhé", false, "17/11/2026 10:00"), m("hv", "em chuyển khoản học phí rồi ạ, thầy gửi em tài liệu khoá học nhé")]],
  ["11 Chọn 6 dòng nhạc", ["RAU_RIA"], [m("gv", "Trong 6 dòng nhạc sau đây, mình chọn giúp thầy một dòng nhạc mà mình yêu thích nhất nhé: 1- TRỊNH CÔNG SƠN 2- GHIBLI 3- BALLAD VN 4- THÁNH CA 5- REVIEW PHIM 6- BALLAD TRUNG", false, "17/11/2026 10:00"), m("hv", "em chọn dòng số 2 ạ")]],
  ["12 Không mở được link Drive", ["GD_XLVD:XU_LY_VAN_DE"], [...DANG_HOC, m("hv", "thầy ơi em không mở được link drive bài học 3, nó báo cần quyền truy cập ạ")]],
  ["15 Video đầu vào để check trình độ", ["CHECK"], [m("hv", "chào thầy, em chưa học đàn bài bản bao giờ, tự mày mò được vài bài, em gửi clip thầy xem em nên bắt đầu từ đâu ạ"), m("hv", "", true)]],
  ["T1 (thực tế) Chưa nhận mail khoá học", ["GD_XLVD:XU_LY_VAN_DE"], [m("gv", "Mình kiểm tra gmail để nhận file tài liệu thầy đã gửi nhé", false, "16/11/2026 21:00"), m("hv", "À e vừa vào gmail mà vẫn chưa thấy mail khoá học thầy gửi á"), m("hv", "Mail của em là hocvien.gia@example.com"), m("hv", "Thầy check lại xem có gửi nhầm sang bạn nào ko thầy?")]],
  ["T2 Sửa bài + báo không mở được video bài 4", ["SUA_BAI", "GD_XLVD:XU_LY_VAN_DE"], [...DANG_HOC, m("hv", "", true), m("hv", "à thầy ơi link video bài 4 em mở không được ạ")]],
];

const ket = [];
const chay = async ([ten, dapAn, list]) => {
  try {
    const r = await goiAI("tomTat", promptThe(list, null), { maxTokens: 3000 });
    const card = xuLyPhien(docJSON(r.text));
    const ra = card.phien_moi.viec.map((x) => x.nhom + (x.luong ? ":" + x.luong : ""));
    ket.push({ ten, dat: JSON.stringify(ra) === JSON.stringify(dapAn), dapAn, ra, luat: card.phien_moi.ghi_chu_luat, usd: r.usd });
  } catch (e) { ket.push({ ten, dat: false, dapAn, ra: ["LỖI: " + (e.code || e.message)], luat: [], usd: 0 }); }
};
for (let i = 0; i < CA.length; i += 3) await Promise.all(CA.slice(i, i + 3).map(chay));
ket.sort((a, b) => a.ten.localeCompare(b.ten));
for (const k of ket) console.log(`${k.dat ? "✓" : "✗"} ${k.ten}\n    đáp án: ${k.dapAn.join(" + ")} | ra: ${k.ra.join(" + ") || "(không)"}${k.luat?.length ? `\n    luật code đã áp: ${k.luat.map((s) => s.split(":")[0]).join(", ")}` : ""}`);
console.log(`\nĐạt ${ket.filter((k) => k.dat).length}/${ket.length} · chi $${ket.reduce((s, k) => s + k.usd, 0).toFixed(3)}`);
