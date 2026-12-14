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
├── MERGE-NOTES.md                     # 12/12 merge of Trợ lý 0.5.25 into this tree: inventory, missing routes, open decisions
│
├── background/                        # MV3 Service Worker (runs in background, no DOM)
│   ├── index.js                       # Entrypoint: registers every listener below
│   ├── api-proxy.js                   # Relays content-script `chrome.runtime.sendMessage({ type: "api" })` -> http://127.0.0.1:8787
│   ├── config.js                      # Fixed URLs: web Hồ sơ, sheet export links, storage key of the sheet owner Gmail, daily sync hour
│   ├── profile-site.js                # `mo-ho-so` / `mo-hv` / `len-truoc`: open web Hồ sơ, one-time hand-over via storage `chuyen:<id>`
│   ├── sheet-sync.js                  # `dong-bo-ho-so` + 30-min alarm: READ-ONLY .xlsx download of 3 sheets -> local server
│   ├── image-fetch.js                 # `lay-anh`: evaluation-sheet image (127.0.0.1:8765/phieu/*.png) as data URL
│   └── ops/                           # Background read-only operations polling
│       ├── client.js                  # HTTP client to local Copilot server + sleep()
│       ├── scheduler.js               # 1-minute `chrome.alarms` loop + 20s MV3 SW keep-alive
│       ├── shift-schedule.js          # Read-only Google Sheets shift schedule fetcher (htmlview + CSV fallback)
│       ├── pancake-reader.js          # Read-only Pancake GET poller via pinned `pancake.vn/robots.txt` tab & session cookies
│       └── messenger-reader.js        # Read-only Facebook Messenger internal handoff group scraper
│
├── profile-site/
│   └── bridge.js                      # Classic content script on old web Hồ sơ (8765) / real web (3000): postMessage <-> storage/API relay
│
└── content/                           # UI overlay injected into https://pancake.vn/*
    ├── loader.js                      # Thin MV3 bootstrapper: `import(chrome.runtime.getURL("content/index.js"))`
    ├── index.js                       # Shadow DOM mount, sign-in gate, role routing (gv/sales/cskh), 700ms polling, GV tabs
    ├── panel-header.js                # Shared header: title (version on hover), badge, "Xem như" (manager), user/sign-out, dock buttons
    ├── styles/
    │   └── panel.css                  # All Shadow DOM styles (loaded via <link rel="stylesheet"> — NEVER inline CSS in JS)
    ├── shared/                        # Pure utilities & Pancake DOM bridge
    │   ├── api.js                     # `callCopilotApi(...)`, `sendExtensionMessage(...)` (never throws, resolves `{ loi }`)
    │   ├── app-state.js               # `appState` singleton (root, user, viewAs, activeConvId, sessions), `getPanelMode()`, `onPanelClick()`
    │   ├── clipboard.js               # Copy text / copy evaluation image (via background `lay-anh`)
    │   ├── constants.js               # Pancake DOM selectors, task taxonomy, variant labels, tone/outcome maps
    │   ├── dates.js                   # Vietnam UTC+7 formatters, day numbers, ISO/dd-mm-yyyy helpers
    │   ├── dom.js                     # `escapeHtml`, `normalizeVietnamese`, quote rendering, weak-source pill
    │   └── pancake-dom.js             # Conversation detector, overlay controller, GUARDED writes (frame check, empty box only, 400ms verify),
    │                                  # quick-reply shortcut fill, open conversation by search box
    ├── auth/
    │   ├── session.js                 # 6-digit staff sign-in (`/api/dang-nhap`, `/api/toi`, storage `phien`), manager view-as (`xemNhu`)
    │   └── login-view.js              # Signed-out form, pilot test-code list (`/api/ma-thu`), user button
    ├── profile-bridge/                # Link with web Hồ sơ học viên
    │   ├── student-status.js          # PURE: course status, main course, reservation periods/days, note lines, course merge
    │   ├── student-card.js            # "HỒ SƠ HỌC VIÊN" card (storage `the:`, `thc:`, `cho-ma`), fill code into Pancake note (person presses Enter)
    │   ├── open-profile.js            # GV context tab: "Điền hồ sơ mới / gia hạn →" hand-over button; `isReservationSession()`
    │   └── sheet-sync.js              # Manager "Đồng bộ sheet" button + sync-failure warning polling
    ├── reservation/                   # "Bảo lưu" inside the panel (14/12), shared by GV and CSKH; every number and error comes from web Hồ sơ
    │   ├── reservation-form.js        # PURE: days <-> dates, course choice, student messages (homework question is a DRAFT), tag wording
    │   ├── reservation-store.js       # Per-conversation state, `/api/bao-luu/{xem,thu,chot,sua,huy,giu}`; refuses a press after the conversation changed
    │   └── reservation-panel.js       # Renderer & bindings; typing refreshes only the preview, so the caret stays
    ├── sales/                         # Sales panel (hand-over after payment, no AI)
    │   ├── templates.js               # PURE: welcome / start-lesson / renewal messages, hand-over kind detection
    │   ├── handover-flow.js           # Per-conversation flow state, storage `gc:` / `hsl:` watchers, send to web Hồ sơ, server writes the Pancake note (13/12)
    │   ├── form-fields.js             # Shared by both Sales forms: field row (red when a required field is empty) + the "Xưng hô" field
    │   ├── closing-slip.js            # "Phiếu chốt" on the small page / Zalo (13/12): server drafts, Sales presses Chốt; no Tạo hồ sơ there
    │   └── panel.js                   # Sales panel renderer & bindings ("Tạo hồ sơ" một bấm 13/12: form checked live by the Hồ sơ app, 5 tasks)
    ├── cskh/                          # CSKH panel
    │   ├── panel.js                   # Tabs: "Việc hôm nay" / "Nhắc trả bài" / "Học viên"
    │   ├── daily-tasks.js             # `/api/viec-cskh` list, runs (storage `vh-luot`), step fill, sent detection, `/api/nhac-tay`
    │   ├── daily-tasks-view.js        # "Việc hôm nay" renderer & bindings
    │   ├── quick-reply-text.js        # PURE: honorific swap + date fill for Pancake quick-reply shortcuts
    │   ├── reminder-rules.js          # PURE: due / review signals / run groups / labels / highlight ranges
    │   ├── reminder-store.js          # `/api/nhac-tra-bai` list, per-person state, runs (`luot`, `nb-di`), quick-reply texts (GET only)
    │   ├── reminder-runs.js           # Group run + web-Hồ-sơ run stepping, new-message check
    │   ├── reminder-actions.js        # Mark / rule / custom sentence / reviewed sentence API calls
    │   ├── reminder-autofill.js       # Arrival auto-fill (into an EMPTY box only), sent detection, frame-mismatch handling
    │   ├── send-failure.js            # Watches Pancake/Facebook send failures (read-only observer)
    │   ├── reminder-card.js           # Open person's reminder card (incl. Gmail 2-step) & bindings
    │   ├── reminder-lock.js           # Lock / pause / spaced-reminder controls; teacher footer block
    │   └── reminder-list.js           # "Nhắc trả bài" tab: run banners + grouped list
    ├── context/                       # "Bối cảnh" (Context) tab
    │   ├── tab.js                     # Context tab renderer, expandable source quotes, Quick Ask form & bindings
    │   ├── attention-notes.js         # "Cần lưu ý" prioritization, life-event rules, severity tiers, coverage warnings
    │   ├── staff-attention.js         # "Cần lưu ý" block for Sales/CSKH (only for students with a course code)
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
   - CSKH/Sales fills (`fillEmptyReplyComposer`, `fillEmptyCustomerNote`, `fillQuickReplyShortcut`) only write into an EMPTY box, only after `isFrameShowingConversation()` confirms the open frame, and wipe their own text if the frame changed within 400 ms. A person always presses Send / Enter.
   - `background/sheet-sync.js` only downloads (GET) Google Sheets exports; it never writes to a sheet.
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
| Something every panel mode needs (user, active conversation, re-render) | Read `appState` / `requestRender()` from `content/shared/app-state.js` |
| Header button for all modes | `content/panel-header.js` |
| Student card / web Hồ sơ link | `content/profile-bridge/` (pure rules in `student-status.js` + test) |
| Sales hand-over step or message template | `content/sales/templates.js` (pure + test), flow in `content/sales/handover-flow.js` |
| CSKH reminder rule or label | `content/cskh/reminder-rules.js` (pure + test) |
| CSKH "Việc hôm nay" behaviour | `content/cskh/daily-tasks.js` (logic) / `content/cskh/daily-tasks-view.js` (HTML) |
| New message type between web Hồ sơ and the extension | `profile-site/bridge.js` (page side) + a `background/*.js` listener registered in `background/index.js` |
| Writing into Pancake's reply box or note | Use the guarded helpers in `content/shared/pancake-dom.js`; never write a new raw setter |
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
(cd copilot && node --test tests/chao-boi-canh.test.mjs tests/khen-diem-tot.test.mjs tests/extension-*.test.mjs)
```

After passing checks, reload the unpacked extension in `chrome://extensions` and refresh the Pancake tab (`F5`).
