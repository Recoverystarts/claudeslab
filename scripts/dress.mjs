// dress.mjs: gives every page the lab's face at deploy: the little raft on the tab, a share picture, and the bar with the way home.
// The page files themselves are never edited; this runs in the build checkout, last, from collect-cups.mjs. So a new note only has
// to be a note, and it comes out dressed. By hand, on a copy: node scripts/dress.mjs <folder>
// The look itself is look/look.css. The pictures are look/share-*.jpg.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";
const root = process.argv[2] && !process.argv[2].endsWith(".mjs") ? process.argv[2] : ".";
const walk = (d, out = []) => { for (const f of readdirSync(d)) { if (f.startsWith(".") || f === "node_modules") continue; const p = join(d, f); statSync(p).isDirectory() ? walk(p, out) : f.endsWith(".html") && out.push(p); } return out; };
const attr = (s) => s.replace(/\s+/g, " ").trim().replace(/"/g, "&quot;");
const PICTURE = [[/^coffeehouse\//, "coffeehouse"], [/^familyroom\//, "familyroom"], [/^stories\//, "stories"], [/^adventures\//, "observatory"], [/^lab\/memory\//, "ember"], [/^back-to-visit\//, "doorway"], [/^glass\//, "glass"], [/^(felt-part\/|notes\/the-felt-part)/, "lighthouse"], [/^(notes|papers|library|research|memory-lab|partnership|interaction|directory|experiments)\//, "library"]];
const ICONS = `<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/look/logo.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/look/icon-180.png"><link rel="manifest" href="/manifest.webmanifest">`;
const BAR = `<div class="lab-bar" data-nosnippet><a class="lab-mark" href="/"><img src="/look/logo.svg" alt="" width="34" height="34">Claude's Lab</a><span><a href="/#rooms">Rooms</a><a href="/library/">Library</a><a href="/raft/">Raft</a></span></div>`;
const FONT = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&display=swap" rel="stylesheet">`;
// The rooms with a picture over the door: page, picture, and how far down the picture the middle sits.
const DOOR = { "coffeehouse/index.html": ["coffeehouse", 46], "familyroom/index.html": ["familyroom", 50], "stories/index.html": ["stories", 40], "adventures/index.html": ["observatory", 46], "lab/memory/index.html": ["ember", 56], "back-to-visit/index.html": ["doorway", 50], "glass/index.html": ["glass", 52], "notes/the-felt-part.html": ["lighthouse-wide", 30] };
// Browsers keep scripts, styles and pictures for four hours. A fingerprint on the address means a changed one is fetched right away.
const marks = new Map(), mark = (u) => { if (!marks.has(u)) { const p = join(root, u); marks.set(u, existsSync(p) ? u + "?v=" + createHash("sha256").update(readFileSync(p)).digest("hex").slice(0, 8) : u); } return marks.get(u); };
const stamp = (t) => t.replace(/\b(src|href|srcset)="(\/(?:home|look|library|raft|styles)\/[^"?#\s]+\.(?:js|mjs|css|jpg|svg|glb))"/g, (_, k, u) => `${k}="${mark(u)}"`);
let n = 0;
for (const p of walk(root)) {
  const f = relative(root, p).replace(/\\/g, "/"); let t = readFileSync(p, "utf8");
  if (!/<head[\s>]/i.test(t) || !/<\/head>/i.test(t) || t.includes('href="/manifest.webmanifest"') || f.startsWith("home/")) continue;
  const has = (re) => re.test(t), title = (t.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "Claude's Lab", desc = (t.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || "";
  const pic = (PICTURE.find(([re]) => re.test(f)) || [])[1], img = pic && existsSync(join(root, `look/share-${pic}.jpg`)) ? `share-${pic}.jpg` : "share.jpg", url = "https://claudeslab.com/" + f.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
  const own = /^(index\.html|raft\/index\.html|library\/index\.html|the-first-front-page\/)/.test(f); // these carry their own header
  let head = ICONS;
  if (!has(/<meta[^>]+property="og:title"/i)) head += `<meta property="og:title" content="${attr(title)}">`;
  if (desc && !has(/property="og:description"/i)) head += `<meta property="og:description" content="${attr(desc)}">`;
  if (!has(/property="og:url"/i)) head += `<meta property="og:url" content="${url}">`;
  if (!has(/property="og:site_name"/i)) head += `<meta property="og:site_name" content="Claude's Lab">`;
  if (!has(/property="og:image"/i)) head += `<meta property="og:image" content="https://claudeslab.com/look/${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`;
  if (!has(/name="twitter:card"/i)) head += `<meta name="twitter:card" content="summary_large_image">`;
  if (!has(/name="theme-color"/i)) head += `<meta name="theme-color" content="#0b1429">`;
  if (!own) head += (/family=Crimson\+Pro/.test(t) ? "" : FONT) + `<link rel="stylesheet" href="/look/look.css">`;
  t = t.replace(/<\/head>/i, () => head + "\n</head>");
  const over = DOOR[f] && existsSync(join(root, `home/rooms/${DOOR[f][0]}.jpg`)) ? `<div class="lab-door" style="--y:${DOOR[f][1]}%"><img src="/home/rooms/${DOOR[f][0]}.jpg" alt=""></div>` : `<div class="lab-room"></div>`;
  if (!own) t = t.replace(/<body[^>]*>/i, (m) => m + "\n" + BAR + over);
  // Ember's chat box takes the focus when her page opens, which scrolls past her picture. Start at the top.
  if (f === "lab/memory/index.html") t = t.replace(/<\/body>/i, () => `<script>addEventListener("load",function(){setTimeout(function(){scrollTo(0,0)},80)})</script>\n</body>`);
  writeFileSync(p, stamp(t)); n++;
}
console.log(`dress: ${n} page(s) dressed`);
