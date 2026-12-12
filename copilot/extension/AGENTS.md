# Copilot Chrome Extension — Agent Guide (`copilot/extension/`)

This directory contains the Manifest V3 Chrome Extension for **Trợ lý Sửa Bài** (Feedback & Operations Copilot on Pancake).
It loads **directly in Chrome via "Load unpacked"** (`copilot/extension/`) with **zero build step**, using native ES Modules in both the background service worker and content scripts.

---

## 1. Architecture & Directory Map

```text
copilot/extension/
├── manifest.json                      # MV3 manifest (module service worker + dynamic ESM content loader)
├── AGENTS.md                          # This guide (keep updated whenever adding/moving modules)
│
├── background/                        # MV3 Service Worker (runs in background, no DOM)
│   ├── index.js                       # Entrypoint: registers API proxy + ops alarm scheduler
│   ├── api-proxy.js                   # Relays content-script `chrome.runtime.sendMessage({ type: "api" })` -> http://127.0.0.1:8787
│   └── ops/                           # Background read-only operations polling
│       ├── client.js                  # HTTP client to local Copilot server + sleep()
│       ├── scheduler.js               # 1-minute `chrome.alarms` loop + 20s MV3 SW keep-alive
│       ├── shift-schedule.js          # Read-only Google Sheets shift schedule fetcher (htmlview + CSV fallback)
│       ├── pancake-reader.js          # Read-only Pancake GET poller via pinned `pancake.vn/robots.txt` tab & session cookies
│       └── messenger-reader.js        # Read-only Facebook Messenger internal handoff group scraper
│
└── content/                           # UI overlay injected into https://pancake.vn/*
    ├── loader.js                      # Thin MV3 bootstrapper: `import(chrome.runtime.getURL("content/index.js"))`
    ├── index.js                       # Shadow DOM mount, conversation store, 700ms polling loop, header/status/tab routing
    ├── styles/
    │   └── panel.css                  # All Shadow DOM styles (loaded via <link rel="stylesheet"> — NEVER inline CSS in JS)
    ├── shared/                        # Pure utilities & Pancake DOM bridge
    │   ├── api.js                     # `callCopilotApi(path, method, body)` wrapper over `chrome.runtime.sendMessage`
    │   ├── constants.js               # Pancake DOM selectors, task taxonomy, variant labels, tone/outcome maps
    │   ├── dates.js                   # Vietnam UTC+7 date/time formatters & follow-up day calculations
    │   ├── dom.js                     # `escapeHtml`, `normalizeVietnamese`, quote rendering, weak-source pill
    │   └── pancake-dom.js             # Active conversation detector, docking overlay controller, React-safe composer insert
    ├── context/                       # "Bối cảnh" (Context) tab
    │   ├── tab.js                     # Context tab renderer, expandable source quotes, Quick Ask form & bindings
    │   ├── attention-notes.js         # "Cần lưu ý" prioritization, life-event rules, severity tiers, coverage warnings
    │   ├── curriculum.js              # "Đang tập" curriculum position renderer & manual lesson override selector
    │   └── calibration.js             # Manager-only blind Chemistry calibration widget
    └── drafting/                      # "Soạn trả lời" (Drafting) tab
        ├── tab.js                     # Form init/DOM sync, variant switcher, generation flow, editable bubbles, insert guard
        ├── validator.js               # Pure client-side draft validator (unit-testable in Node; mirrors server/prompts.mjs)
        ├── prescription-book.js       # `/api/so-thuoc` catalog loader, piece matcher, gallery clip matcher, hand-error priority
        ├── classic-form.js            # Variants A / C / C+ form renderer
        ├── prescription-form.js       # Variant S ("Sổ thuốc" 6-step form) renderer & event bindings
        └── one-tap-form.js            # Variant T ("Sửa bài" one-tap form) renderer & event bindings
```

---

## 2. Hard Invariants (NEVER Break These)

1. **Zero-build MV3 native ES Modules:**
   - Do **not** introduce TypeScript/JSX/bundlers unless explicitly requested.
   - Always use explicit `.js` relative import extensions (`import { x } from "./foo.js"`).
   - Every file under `content/` is exposed via `web_accessible_resources: ["content/*"]` in `manifest.json` so `content/loader.js` can dynamically import `content/index.js`.
2. **Strictly Read-Only on External Sites (Pancake, Messenger, Google Sheets):**
   - `background/ops/pancake-reader.js` may **ONLY** send HTTP `GET` requests to Pancake. Never mark read, open chats, change tags, write notes, or send messages.
   - `content/shared/pancake-dom.js` (`insertIntoReplyComposer`) may **ONLY** populate `#replyBoxComposer` when the teacher explicitly clicks insert. Never trigger send.
3. **Never Mutate Pancake's React-Managed DOM Tree:**
   - Mount the extension host `#tro-ly-sua-bai` directly onto `document.body` using an open Shadow DOM (`attachShadow({ mode: "open" })`), positioned over `.info-view__wrapper > .order-list`.
   - Injecting nodes inside Pancake's React container previously broke Pancake's video player.
4. **MV3 Service Worker Keep-Alive:**
   - `background/ops/scheduler.js` pings `chrome.runtime.getPlatformInfo` every 20s during long Pancake/Messenger polls so Chrome does not terminate the service worker after 30s of idle extension-API time.
5. **Validator Parity with Local Server:**
   - `content/drafting/validator.js` mirrors formal draft checks from `copilot/server/prompts.mjs` so teachers get instant re-validation while editing draft bubbles.
   - Whenever validation rules change in `copilot/server/prompts.mjs`, update `content/drafting/validator.js` AND keep `copilot/tests/chao-boi-canh.test.mjs` and `copilot/tests/khen-diem-tot.test.mjs` passing.

---

## 3. Coding & Naming Conventions

- **100% English** for all:
  - Directory names, file names (`kebab-case.js` / `panel.css`)
  - Functions, variables, constants, CSS class names, and code comments
- **Vietnamese is ONLY allowed for:**
  1. **User-facing UI copy** (Vietnamese labels, buttons, tooltips, validation messages shown to teachers)
  2. **Vietnamese domain NLP/regex patterns** (e.g., honorifics, music terminology, bereavement/milestone detectors)
  3. **Local server wire contract** (`http://127.0.0.1:8787` JSON field names and route paths like `/api/hoi-thoai/:id/the`, `/api/van-hanh/du-lieu`, `loi`, `tacVu`, `sLoi`, `viTri`, `khenChon`, `dapHv`, `banViet`, `phamVi`, `xung_ho`, `dang_tap`). Do **not** rename these JSON keys until `copilot/server/` is updated in lockstep.
- **Formatting & modularity:**
  - One clear responsibility per file; keep functions readable (no multi-statement one-liners or golfed code).
  - Put all styling in `content/styles/panel.css`; avoid adding new inline `style="..."` strings in HTML templates.
  - Always escape interpolated strings with `escapeHtml()` from `content/shared/dom.js`.

---

## 4. Where to Add New Features

| Change you need | File(s) to edit |
|---|---|
| New Pancake DOM selector or task/tone/variant constant | `content/shared/constants.js` |
| New block or card inside the Context ("Bối cảnh") tab | Create a module in `content/context/<feature>.js`, wire it into `content/context/tab.js` |
| New draft form mode or field | Add/edit under `content/drafting/`, wire DOM sync in `syncFormFromDom()` inside `content/drafting/tab.js` |
| New formal draft rule (e.g., forbidden word, clip check) | `content/drafting/validator.js` + matching rule in `copilot/server/prompts.mjs` + unit test in `copilot/tests/` |
| New background polling source (Sheet, Pancake, Messenger) | Add a reader module in `background/ops/<source>-reader.js`, invoke it from `background/ops/scheduler.js` |
| New API endpoint call from UI | Call `callCopilotApi(...)` from `content/shared/api.js` (proxied automatically by `background/api-proxy.js`) |
| Visual / layout tweaks | `content/styles/panel.css` |

---

## 5. Verification Checklist Before Finishing Any Edit

Run these commands from the repository root after editing anything in `copilot/extension/`:

```bash
# 1. Syntax-check every JS file and verify zero broken relative imports
node -e '
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const root = path.resolve("copilot/extension");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
for (const rel of [manifest.background.service_worker, ...manifest.content_scripts.flatMap((c) => c.js)]) {
  if (!fs.existsSync(path.join(root, rel))) throw new Error("Missing: " + rel);
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".js") ? [path.join(d, e.name)] : []);
for (const f of walk(root)) {
  execFileSync(process.execPath, ["--check", f]);
  for (const m of fs.readFileSync(f, "utf8").matchAll(/(?:from|import)\s+["\x27](\.[^"\x27]+)["\x27]/g)) {
    if (!fs.existsSync(path.resolve(path.dirname(f), m[1]))) throw new Error(`Broken import: ${f} -> ${m[1]}`);
  }
}
console.log("Extension OK");
'

# 2. Run extension-coupled unit tests
(cd copilot && node --test tests/chao-boi-canh.test.mjs tests/khen-diem-tot.test.mjs)
```

After passing checks, reload the unpacked extension in `chrome://extensions` and refresh the Pancake tab (`F5`).
