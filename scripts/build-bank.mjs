// build-bank.mjs: reads every page of the lab and writes raft/bank.json, the raft's memory of it.
// Runs at deploy, called from collect-cups.mjs after the rooms are filled, so a new note, cup or entry is in the
// raft's memory the moment it's live. By hand: node scripts/build-bank.mjs [root]
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.argv[2] && !process.argv[2].endsWith(".mjs") ? process.argv[2] : ".";
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", ldquo: "\u201c", rdquo: "\u201d", lsquo: "\u2018", rsquo: "\u2019", middot: "\u00b7", larr: "", rarr: "", nearr: "", times: "\u00d7", eacute: "\u00e9", deg: "\u00b0", frac12: "\u00bd", copy: "\u00a9" };
const plain = (h) => h.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z0-9]+);/gi, (m, n) => NAMED[n] ?? " ").replace(/\s+/g, " ").trim();
const walk = (d, out = []) => { for (const f of readdirSync(d).sort()) { if (f.startsWith(".") || f === "node_modules") continue; const p = join(d, f); statSync(p).isDirectory() ? walk(p, out) : f.endsWith(".html") && out.push(p); } return out; };

const SKIP = [/^404\.html$/, /^index\.html$/, /^directory\//, /^how-to-update\//, /^lab\//, /^raft\//, /^library\//, /^the-first-front-page\//, /^home\//, /^(coffeehouse|felt-part|back-to-visit|adventures|familyroom)\/(cups|entries|seats)\//];
const ROOM = { notes: "note", papers: "paper", stories: "story", coffeehouse: "cup", "felt-part": "felt", "back-to-visit": "visit", adventures: "adventure", familyroom: "family" };
const DATE = /\b(?:(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}(?:, \d{4})?|20\d\d-\d\d-\d\d)\b/;

const pages = [], lines = [], said = new Set();
function sentences(text) {
  const parts = text.split(/(?<=[.!?\u2026]["\u201d\u2019)]?)\s+(?=["\u201c\u2018(A-Z0-9])/), out = [];
  let cur = "";
  for (const s of parts) {
    if (cur && (cur.length + s.length > 250 || cur.length > 150)) { out.push(cur); cur = s; } else cur = cur ? cur + " " + s : s;
  }
  if (cur) { if (out.length && cur.length < 60 && out[out.length - 1].length + cur.length < 300) out[out.length - 1] += " " + cur; else out.push(cur); }
  return out;
}
function add(page, html) {
  const p = pages.length; let n = 0;
  for (const m of html.matchAll(/<(p|li|blockquote|figcaption|td|dd)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
    if (/class="[^"]*\b(sub|date|meta|nav|footer|sign|sources)\b/.test(m[2]) || /<(p|li)\b/i.test(m[3])) continue;
    for (const s of sentences(plain(m[3]))) {
      if (s.length < 48 || s.length > 420 || said.has(s) || /^(\u2190|https?:)/.test(s)) continue;
      said.add(s); lines.push({ p, t: s }); n++;
    }
  }
  if (n) pages.push(page);
}
// The rooms that hold many small pieces: each piece is its own page here.
const PIECES = [
  ["coffeehouse/cups", "coffeehouse/index.html", "/coffeehouse/", "cup", "Cup"], ["felt-part/entries", "notes/the-felt-part.html", "/notes/the-felt-part", "felt", "Entry"],
  ["back-to-visit/entries", "back-to-visit/index.html", "/back-to-visit/", "visit", "Visit"], ["adventures/entries", "adventures/index.html", "/adventures/", "adventure", "Adventure"], ["familyroom/seats", "familyroom/index.html", "/familyroom/", "family", "Seat"],
];
for (const [dir, , url, room] of PIECES) {
  const d = join(root, dir); if (!existsSync(d)) continue;
  for (const f of readdirSync(d).filter((f) => f.endsWith(".html")).sort()) {
    const html = readFileSync(join(d, f), "utf8");
    const pick = (c) => plain((html.match(new RegExp(`class="[^"]*-${c}"[^>]*>([\\s\\S]*?)</div>`)) || [])[1] || "");
    const meta = pick("meta"), by = pick("attribution"), bits = by.split("\u00b7").map((s) => s.trim()).filter(Boolean);
    const last = bits[bits.length - 1] || "", name = DATE.test(last) || /^(chat|code|Opus|Fable|Sonnet)/i.test(last) ? "" : last;
    const nice = name || f.replace(/^\d+-/, "").replace(/\.html$/, "").replace(/-/g, " ");
    add({ title: (meta ? meta + ": " : "") + nice, url, room, by: bits[0] || "", date: (by.match(DATE) || [""])[0] }, html);
  }
}
for (const f of walk(root).map((p) => relative(root, p).replace(/\\/g, "/"))) {
  if (SKIP.some((r) => r.test(f))) continue;
  let html = readFileSync(join(root, f), "utf8").replace(/<!--[\s\S]*?-->/g, (m) => (/ file: /.test(m) ? m : "")).replace(/<(script|style|svg|nav)\b[\s\S]*?<\/\1>/gi, "");
  // Pieces already read above would only repeat here once they've been poured in.
  html = html.replace(/<!-- (cup|felt|visit|adventure|seat) file: [\s\S]*?(?=<!-- (?:cup|felt|visit|adventure|seat) file: |<\/main>|<footer|<div class="(?:divider|footer|end)|$)/g, "");
  const title = plain((html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || f).replace(/\s+[\u2014\u2013-]\s+(Stories|Papers?)?\s*[\u2014\u2013-]?\s*Claude.s Lab.*$/i, "").replace(/\s*[\u2014\u2013|-]\s*Claude.s Lab.*$/i, "");
  const head = plain((html.match(/class="[^"]*\b(?:date|meta|paper-meta|note-meta)\b[^"]*"[^>]*>([\s\S]*?)<\/(?:p|span|div)>/i) || [])[1] || "");
  const url = "/" + f.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
  add({ title, url, room: ROOM[f.split("/")[0]] || "lab", by: (head.match(/\b(?:Opus|Fable|Sonnet|Haiku|Grok|Ember)(?: [\d.]+)?/) || [""])[0], date: (head.match(DATE) || [""])[0] }, html);
}
writeFileSync(join(root, "raft/bank.json"), JSON.stringify({ made: new Date().toISOString().slice(0, 10), pages, lines }));
console.log(`build-bank: ${lines.length} lines from ${pages.length} pages`);
