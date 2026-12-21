// Lệnh quét trước khi đẩy (copilot/scripts/quet-truoc-khi-day.sh). 19/12, BÍ THƯ gật:
// git không so được thì lệnh phải thoát 2 và in "KHÔNG quét được", không bao giờ in "Sạch".
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const LENH = fileURLToPath(new URL("../scripts/quet-truoc-khi-day.sh", import.meta.url));
const chay = (quetTu, ...thamSo) => spawnSync("bash", [LENH, ...thamSo], { encoding: "utf8", env: { ...process.env, QUET_TU: quetTu } });

test("mốc so không có trong kho ⇒ thoát 2, báo KHÔNG quét được, không báo Sạch", () => {
  for (const thamSo of [[], ["--ca-dang-sua"]]) {
    const r = chay("moc-khong-co-trong-kho-19-12", ...thamSo);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /KHÔNG quét được/);
    assert.doesNotMatch(r.stdout, /Sạch/);
  }
});

test("mốc hợp lệ, không có gì mới (HEAD..HEAD) ⇒ không thoát 2", () => {
  const r = chay("HEAD");
  assert.notEqual(r.status, 2);
  assert.doesNotMatch(r.stderr, /KHÔNG quét được/);
});
