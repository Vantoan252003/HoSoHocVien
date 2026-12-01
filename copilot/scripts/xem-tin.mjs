// In vài tin theo mã m… của một hội thoại đã lưu thẻ (để đối chiếu). Cắt 110 ký tự.
import { readdirSync } from "node:fs";
import { layTinNhan } from "../server/pancake.mjs";
const f = readdirSync(new URL("../data-private/the-boi-canh/", import.meta.url)).find((x) => x.includes(process.argv[2]));
const { list } = await layTinNhan(decodeURIComponent(f.replace(/\.json$/, "")));
for (const code of process.argv.slice(3)) { const m = list[Number(code.slice(1)) - 1]; if (m) console.log(`${code} · ${m.vai} · ${m.t} · ${m.clip ? "[clip] " : ""}${m.text.slice(0, 110)}`); }
