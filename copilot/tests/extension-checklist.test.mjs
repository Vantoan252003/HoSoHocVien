// 15/12 thầy: tab Checklist beside Bối cảnh and Soạn trả lời. Fake rows only.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

import { appState } from "../extension/content/shared/app-state.js";
import { checklist } from "../extension/content/checklist/checklist-store.js";
import * as view from "../extension/content/checklist/checklist-view.js";

const now = Date.now();
const row = (extra = {}) => ({ conv: "111_1", ten: "HV giả", ma: "A99001", loai: "Sửa bài", nhom: "ton", tu: now - 7 * 3600e3, han: now + 20 * 60e3, hoi: false, ghi: "", ...extra });
const tabs = (html) => [...html.matchAll(/data-tab="(\w+)"/g)].map((match) => match[1]);

beforeEach(() => {
  Object.assign(appState, { user: { id: "G1", ten: "GV giả", vai: "gv" }, activeConvId: "111_1", viewAs: null });
  Object.assign(checklist, { exit: null, answer: null, ask: null, msg: "", error: "", busy: false, data: { thu: false, dung: null, cu: false, loi: null, moi: null, ca: { id: "G1", ten: "GV giả", tu: now, den: now + 3 * 3600e3, dich: 18, wu: 2.3 }, giu: [row()], ke: [row({ conv: "111_2" })], xong: [{ conv: "111_3", ten: "Xong", ma: null, loai: "Giải đáp", luc: now }] } });
});

test("no checklist for this person: the panel keeps its two tabs, nothing before a card is read", () => {
  checklist.data = { an: true };
  assert.deepEqual(tabs(view.renderTeacherTabs(true, "ctx")), ["ctx", "draft"]);
  assert.equal(view.renderTeacherTabs(false, "ctx"), "");
  assert.equal(view.renderHolderNotice(), "");
});

test("with a checklist: three tabs in thầy's order, counted", () => {
  const html = view.renderTeacherTabs(false, "list");
  assert.deepEqual(tabs(html), ["list", "ctx", "draft"]);
  assert.match(html, /Checklist · 1/);
});

test("only rows in hand can be passed on; the tick itself is not a button", () => {
  const html = view.renderChecklist();
  assert.deepEqual([...html.matchAll(/data-exit="([^"]+)"/g)].map((match) => match[1]), ["111_1"]);
  assert.ok(!/<(button|input)[^>]*cl-box/.test(html));
  assert.match(html, /2,3 \/ 18 WU/);
});

test("text typed by people is escaped", () => {
  checklist.data.giu = [row({ ten: "<img src=x>", ghi: "Sales nhờ: <b>gấp</b>" })];
  assert.ok(!/<img|<b>gấp/.test(view.renderChecklist()));
});

test("another GV is on the open conversation ⇒ notice; my own or a trial run ⇒ none", () => {
  checklist.data.moi = { tt: "giu", id: "G2", ten: "GV khác", han: now };
  assert.match(view.renderHolderNotice(), /GV khác<\/b> đang giữ ca này/);
  checklist.data.thu = true;
  assert.equal(view.renderHolderNotice(), "");
  Object.assign(checklist.data, { thu: false, moi: { tt: "giu", id: "G1", ten: "GV giả", han: now } });
  assert.equal(view.renderHolderNotice(), "");
});
