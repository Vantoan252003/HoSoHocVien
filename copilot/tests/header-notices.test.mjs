// 17/12 (TRUNG ƯƠNG, sau khi soát phần Antigravity): GV bấm ⋯ rồi sang Bối cảnh trong 10 giây đếm ngược; lượt hỏi 15 giây
// có dữ liệu mới thì khung từng chèn thêm thanh Hoàn tác THỨ HAI lên trên thanh cũ, nút của nó không gắn việc ⇒ bấm không ăn,
// lệnh vẫn gửi. Nay: gỡ mọi thanh cũ rồi mới chèn, chèn xong gắn lại nút. Chỉ dữ liệu giả.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { HEADER_NOTICE_SELECTOR, replaceHeaderNotices } from "../extension/content/shared/header-notices.js";

// A tiny stand-in for the panel: a list of notices under the header, in document order.
function fakePanel(ids) {
  const nodes = ids.map((id) => ({ id }));
  const notices = HEADER_NOTICE_SELECTOR.split(",").map((s) => s.trim().slice(1));
  const steps = [];
  const root = {
    querySelectorAll: (selector) => {
      assert.equal(selector, HEADER_NOTICE_SELECTOR);
      return nodes.filter((n) => notices.includes(n.id)).map((n) => ({ remove: () => { nodes.splice(nodes.indexOf(n), 1); steps.push(`gỡ ${n.id}`); } }));
    },
  };
  const panelEl = {
    querySelector: (selector) => (selector === ".header" ? {
      insertAdjacentHTML: (where, html) => {
        assert.equal(where, "afterend");
        const added = [...html.matchAll(/<(?:p|div)[^>]* id="(holderNotice|exitWaitBanner)"/g)].map((m) => ({ id: m[1] }));
        nodes.unshift(...added);
        steps.push(`chèn ${added.map((n) => n.id).join("+")}`);
      },
    } : null),
  };
  return { nodes, steps, root, panelEl };
}

const BANNER = '<div id="exitWaitBanner"><button id="exitUndo">Hoàn tác</button></div>';
const HOLDER = '<p class="cl-note" id="holderNotice"><b>GV giả</b> đang giữ ca này</p>';

test("lượt hỏi lặng trong 10 giây đếm ngược: chỉ còn MỘT thanh Hoàn tác, gắn nút SAU khi chèn", () => {
  const p = fakePanel(["exitWaitBanner", "holderNotice", "khac"]);
  replaceHeaderNotices(p.root, p.panelEl, BANNER + HOLDER, () => p.steps.push("gắn nút"));
  assert.deepEqual(p.nodes.map((n) => n.id), ["exitWaitBanner", "holderNotice", "khac"], "không chồng thanh thứ hai; phần khác giữ nguyên");
  assert.deepEqual(p.steps, ["gỡ exitWaitBanner", "gỡ holderNotice", "chèn exitWaitBanner+holderNotice", "gắn nút"]);
});

test("gọi nhiều lượt liền nhau (mỗi 15 giây) vẫn không nhân thanh", () => {
  const p = fakePanel([]);
  for (let i = 0; i < 3; i++) replaceHeaderNotices(p.root, p.panelEl, BANNER, () => {});
  assert.equal(p.nodes.filter((n) => n.id === "exitWaitBanner").length, 1);
});

test("đã sót hai thanh từ trước: gỡ cả hai", () => {
  const p = fakePanel(["exitWaitBanner", "exitWaitBanner"]);
  replaceHeaderNotices(p.root, p.panelEl, BANNER, () => {});
  assert.equal(p.nodes.filter((n) => n.id === "exitWaitBanner").length, 1);
});

test("hết 10 giây hoặc đã Hoàn tác (không còn gì để hiện): gỡ thanh cũ, không chèn gì", () => {
  const p = fakePanel(["exitWaitBanner", "holderNotice"]);
  replaceHeaderNotices(p.root, p.panelEl, "", () => p.steps.push("gắn nút"));
  assert.deepEqual(p.nodes, []);
  assert.deepEqual(p.steps, ["gỡ exitWaitBanner", "gỡ holderNotice", "gắn nút"]);
});

test("index.js: lượt vẽ lặng đi qua replaceHeaderNotices và gắn lại nút Hoàn tác", () => {
  const src = fs.readFileSync(new URL("../extension/content/index.js", import.meta.url), "utf8");
  const quiet = src.slice(src.indexOf("checklist.onQuietUpdate"), src.indexOf("startChecklistPolling();"));
  assert.match(quiet, /replaceHeaderNotices\(root, panelEl, renderExitWaitBanner\(\) \+ renderHolderNotice\(\), bindExitWaitBanner\)/);
  assert.doesNotMatch(quiet, /insertAdjacentHTML/, "không chèn thẳng nữa");
});
