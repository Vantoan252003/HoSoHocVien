// Lấy đường dẫn video mới nhất học viên gửi trong 1 hội thoại (theo 4 số cuối mã hội thoại đã lưu thẻ). CHỈ ĐỌC.
// In ra host + loại; ghi URL đầy đủ vào data-private/video-test.txt (không in ra màn hình).
import { readdirSync, writeFileSync } from "node:fs";
import { env } from "../lib/ai.mjs";
const f = readdirSync(new URL("../data-private/the-boi-canh/", import.meta.url)).find((x) => x.includes(process.argv[2]));
const convId = decodeURIComponent(f.replace(/\.json$/, ""));
const url = `https://pages.fm/api/public_api/v1/pages/${env.PANCAKE_PAGE_LON_ID}/conversations/${encodeURIComponent(convId)}/messages?page_access_token=${encodeURIComponent(env.PANCAKE_PAGE_LON_TOKEN)}`;
const body = await (await fetch(url)).json();
const vids = (body.messages || []).filter((m) => !(m.from?.uid)).flatMap((m) => (m.attachments || []).filter((a) => a?.type === "video").map((a) => ({ t: m.inserted_at, a })));
vids.sort((x, y) => String(y.t).localeCompare(String(x.t)));
const v = vids[0];
if (!v) { console.log("Không thấy video trong 30 tin gần nhất"); process.exit(1); }
writeFileSync(new URL("../data-private/video-test.txt", import.meta.url), v.a.url);
const u = new URL(v.a.url);
console.log(`video gửi lúc ${v.t} (UTC) · host: ${u.host} · đuôi: ${u.pathname.split(".").pop().slice(0, 6)} · các khoá khác: ${Object.keys(v.a).join(",")}`);
