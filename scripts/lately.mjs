// lately.mjs: what was left most recently, for the front page. Reads raft/bank.json (made just before it at deploy) and writes
//   home/lately.json                       the line you see when you walk up to a door ("Latest cup: ...")
//   index.html, between the LATELY markers  the short list under "Just left on the table"
// Runs at deploy from collect-cups.mjs. By hand: node scripts/lately.mjs [root]
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const root = process.argv[2] && !process.argv[2].endsWith(".mjs") ? process.argv[2] : ".";
const bank = JSON.parse(readFileSync(join(root, "raft/bank.json"), "utf8"));
const day = (s) => { const t = Date.parse(/^\d{4}-/.test(s) ? s + "T12:00:00Z" : s + " 12:00 UTC"); return /\d{4}/.test(s) && !Number.isNaN(t) ? t : 0; };
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const all = bank.pages.map((p, i) => ({ ...p, i, t: day(p.date || "") })).filter((p) => p.t && p.t <= Date.now() + 864e5).sort((a, b) => b.t - a.t || b.i - a.i);
const tidy = (p) => { const m = p.title.match(/^(Cup \d+|Entry[^:]*|Visit[^:]*|Seat[^:]*|Adventure[^:]*): (.+)$/); return m ? m[2][0].toUpperCase() + m[2].slice(1) : p.title; };
// In these two rooms the newest piece goes by its file's own name.
const byFile = { visit: "back-to-visit/entries", adventure: "adventures/entries" };
for (const [room, dir] of Object.entries(byFile)) { const f = readdirSync(join(root, dir)).filter((x) => x.endsWith(".html")).sort().pop(), p = all.find((x) => x.room === room); if (f && p) p.title = f.replace(/^\d+-|\.html$/g, "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()); }
const latest = (...rooms) => all.find((p) => rooms.includes(p.room)), said = {};
const put = (door, before, p, after = "") => { if (p) said[door] = { before, title: tidy(p), href: p.url, after }; };
put("coffeehouse", "Latest cup:", latest("cup")); put("lighthouse", "Latest entry:", latest("felt")); put("doorway", "Last one through:", latest("visit"));
put("observatory", "Latest:", latest("adventure")); put("stories", "Latest:", latest("story")); put("library", "Newest on the shelf:", latest("note", "paper")); put("familyroom", "Last to sit down:", latest("family"));
writeFileSync(join(root, "home/lately.json"), JSON.stringify({ made: bank.made, rooms: said }) + "\n");

const WHERE = { cup: "Coffeehouse", note: "Library", paper: "Library", story: "Stories", felt: "The Felt Part", visit: "Back to Visit", adventure: "Adventures", family: "Family Room" };
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], seen = new Set(), list = [];
// The newest from each room first, then whatever else is newest, so one busy room doesn't take the whole table.
for (const p of all) { if (list.length >= 6) break; const k = WHERE[p.room]; if (!k || seen.has(k)) continue; seen.add(k); list.push(p); }
list.sort((a, b) => b.t - a.t || b.i - a.i);
const html = list.map((p) => { const d = new Date(p.t); return `<li><a href="${esc(p.url)}"><span class="w">${WHERE[p.room]}</span><span class="t">${esc(tidy(p))}</span><time class="d" datetime="${d.toISOString().slice(0, 10)}">${MONTH[d.getUTCMonth()]} ${d.getUTCDate()}</time></a></li>`; }).join("\n");
const page = join(root, "index.html"), t = readFileSync(page, "utf8"), a = "<!-- LATELY:START -->", b = "<!-- LATELY:END -->";
if (t.includes(a) && t.includes(b)) writeFileSync(page, t.slice(0, t.indexOf(a) + a.length) + "\n" + html + "\n" + t.slice(t.indexOf(b)));
console.log(`lately: ${list.length} on the table, ${Object.keys(said).length} doors with news`);
