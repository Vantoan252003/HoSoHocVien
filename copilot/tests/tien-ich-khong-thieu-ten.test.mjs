// 15/12 lỗi thật: khung Sales bấm Tự học / Đồng hành không được, vì sales/panel.js gọi pickChoice mà chưa nhập.
// Các bài kiểm khác không vẽ tới đường đó nên không bắt được. Bài này quét TOÀN BỘ extension/content:
//  (1) tên dùng mà chưa khai, chưa nhập (eslint, luật no-undef; eslint có sẵn ở frontend/node_modules, không cài thêm);
//  (2) nhập một tên mà file kia không xuất (cả tiện ích không nạp được).
// Hỏng thì báo đúng file:dòng.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("../extension/", import.meta.url));
const CONTENT = path.join(ROOT, "content");
const FRONTEND = fileURLToPath(new URL("../../frontend/", import.meta.url));

const listJs = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listJs(full) : entry.name.endsWith(".js") ? [full] : [];
  });
const files = listJs(CONTENT);
const rel = (file) => path.relative(ROOT, file);

test("Tiện ích: không có tên nào dùng mà chưa khai hay chưa nhập (no-undef, cả extension/content)", async (t) => {
  let ESLint, globals;
  try {
    const req = createRequire(path.join(FRONTEND, "package.json"));
    ({ ESLint } = await import(pathToFileURL(req.resolve("eslint")).href));
    globals = (await import(pathToFileURL(req.resolve("globals")).href)).default;
  } catch {
    t.skip("máy này chưa có frontend/node_modules (eslint): chạy npm install ở frontend rồi chạy lại");
    return;
  }
  const eslint = new ESLint({
    cwd: ROOT,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ["**/*.js"],
        languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: { ...globals.browser, chrome: "readonly" } },
        rules: { "no-undef": "error" },
      },
    ],
  });
  const results = await eslint.lintFiles(files);
  assert.equal(results.length, files.length, "eslint không quét đủ file");
  const problems = results.flatMap((result) =>
    result.messages.map((m) => `${rel(result.filePath)}:${m.line}:${m.column} ${m.message}`),
  );
  assert.deepEqual(problems, [], `Tên dùng mà chưa khai/chưa nhập:\n${problems.join("\n")}`);
});

// ---- (2) every named import from a relative file must exist among that file's exports.
const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const exportCache = new Map();
function exportsOf(file) {
  if (exportCache.has(file)) return exportCache.get(file);
  const names = new Set();
  exportCache.set(file, names);
  const code = stripComments(fs.readFileSync(file, "utf8"));
  for (const m of code.matchAll(/\bexport\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of code.matchAll(/\bexport\s+default\b/g)) names.add("default");
  for (const m of code.matchAll(/\bexport\s*\{([^}]*)\}(\s*from\s*["']([^"']+)["'])?/g)) {
    for (const part of m[1].split(",").map((s) => s.trim()).filter(Boolean)) names.add(part.split(/\s+as\s+/).pop().trim());
  }
  for (const m of code.matchAll(/\bexport\s*\*\s*from\s*["'](\.[^"']+)["']/g)) {
    for (const n of exportsOf(path.resolve(path.dirname(file), m[1]))) if (n !== "default") names.add(n);
  }
  return names;
}

test("Tiện ích: mọi tên nhập từ file khác đều có trong file đó (thiếu là cả tiện ích không nạp được)", () => {
  const problems = [];
  for (const file of files) {
    const code = stripComments(fs.readFileSync(file, "utf8"));
    for (const m of code.matchAll(/\bimport\s+([\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*["'](\.[^"']+)["']/g)) {
      const target = path.resolve(path.dirname(file), m[3]);
      const line = code.slice(0, m.index).split("\n").length;
      if (!fs.existsSync(target)) {
        problems.push(`${rel(file)}:${line} không có file ${m[3]}`);
        continue;
      }
      const have = exportsOf(target);
      for (const part of m[2].split(",").map((s) => s.trim()).filter(Boolean)) {
        const name = part.split(/\s+as\s+/)[0].trim();
        if (!have.has(name)) problems.push(`${rel(file)}:${line} nhập "${name}" mà ${m[3]} không xuất`);
      }
    }
  }
  assert.deepEqual(problems, [], `Nhập tên không có:\n${problems.join("\n")}`);
});
