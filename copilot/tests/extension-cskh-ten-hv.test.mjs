// 15/12 SỞ GIÁO DỤC: CSKH gửi yêu cầu GV phải kèm tên học viên (Page nhỏ, Zalo: GV chỉ thấy "Học viên").
// Uỷ ban đợt 2, Checklist mục 7: ô gõ trong khung CSKH có id cố định để cách chặn vẽ lại chung giữ con trỏ.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.chrome = { storage: { local: { get: async () => ({}) } }, runtime: { sendMessage: (_m, reply) => reply({ loi: "giả" }) } };
const { appState } = await import("../extension/content/shared/app-state.js");
const { getOpenStudentName } = await import("../extension/content/cskh/panel.js");
const { getReservationState } = await import("../extension/content/reservation/reservation-store.js");
const { reminderState } = await import("../extension/content/cskh/reminder-store.js");
const { dailyTasks } = await import("../extension/content/cskh/daily-tasks.js");

test("tên học viên: theo hồ sơ trước, rồi danh sách nhắc, rồi Việc hôm nay; không có thì để trống", () => {
  appState.activeConvId = "111_1";
  getReservationState("111_1").data = { khoa: [{ ten: "Học Viên Giả" }, { ten: "Học Viên Giả" }] };
  assert.equal(getOpenStudentName(), "Học Viên Giả");
  getReservationState("111_1").data = { khoa: [{ ten: "Con Một" }, { ten: "Con Hai" }] };
  assert.equal(getOpenStudentName(), "Con Một, Con Hai", "hai con một phụ huynh: đủ hai tên");
  appState.activeConvId = "111_2";
  reminderState.ds = { ds: [{ conv: "111_2", ten: "Tên Trong Danh Sách Nhắc" }] };
  assert.equal(getOpenStudentName(), "Tên Trong Danh Sách Nhắc");
  appState.activeConvId = "111_3";
  dailyTasks.ds = [{ conv: "111_3", ten: "Tên Trong Việc Hôm Nay" }];
  assert.equal(getOpenStudentName(), "Tên Trong Việc Hôm Nay");
  appState.activeConvId = "111_4";
  assert.equal(getOpenStudentName(), "");
});

test("khung CSKH truyền tên vào nút gửi yêu cầu GV, như bên Sales", () => {
  const src = fs.readFileSync(new URL("../extension/content/cskh/panel.js", import.meta.url), "utf8");
  assert.match(src, /bindAskGv\(\(\) => getOpenStudentName\(\)\)/);
});

test("mọi ô gõ trong khung CSKH có id cố định (giữ con trỏ khi Việc hôm nay làm mới mỗi phút)", () => {
  const dir = new URL("../extension/content/cskh/", import.meta.url);
  for (const file of fs.readdirSync(dir)) {
    const src = fs.readFileSync(new URL(file, dir), "utf8");
    for (const tag of src.match(/<(input|textarea)\b[^>]*>/g) || []) assert.match(tag, /\bid="[A-Za-z]+"/, `${file}: ${tag.slice(0, 60)}`);
  }
});
