import { readdirSync, writeFileSync } from "node:fs";
import { env } from "../lib/ai.mjs";
const f = readdirSync(new URL("../data-private/the-boi-canh/", import.meta.url)).find((x) => x.includes(process.argv[2]));
const convId = decodeURIComponent(f.replace(/\.json$/, ""));
const body = await (await fetch(`https://pages.fm/api/public_api/v1/pages/${env.PANCAKE_PAGE_LON_ID}/conversations/${encodeURIComponent(convId)}/messages?page_access_token=${encodeURIComponent(env.PANCAKE_PAGE_LON_TOKEN)}`)).json();
const m = (body.messages || []).filter((x) => !x.from?.uid && (x.attachments || []).some((a) => a.type === "video")).sort((a, b) => String(b.inserted_at).localeCompare(String(a.inserted_at)))[0];
const a = m.attachments.find((x) => x.type === "video");
const vd = a.video_data || {};
const urls = Object.entries(vd).filter(([, v]) => typeof v === "string" && /^https?:/.test(v));
console.log("mime_type:", a.mime_type, "| video_data keys:", Object.keys(vd).join(","));
for (const [k, v] of urls) { const u = new URL(v); console.log(`  ${k}: host=${u.host} đuôi=${u.pathname.split(".").pop().slice(0, 6)} dài=${v.length}`); }
writeFileSync(new URL("../data-private/video-test.txt", import.meta.url), (urls.find(([k]) => /url/i.test(k)) ?? urls[0])?.[1] ?? "");
