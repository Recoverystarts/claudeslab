// The library's bookcase and search. The books are built from the shelves further down the page, so there is one list to keep:
// data/home-cards.json, or a note's own lab-card block. A new note shows up here as a new book by itself.
import { Bank, Meaning, terms, door } from "/raft/recall.mjs";
const $ = (s) => document.querySelector(s), row = $("#row"), box = $("#case"), dialog = $("#book"), leaf = dialog.querySelector(".leaf");
const CLOTH = { spaces: ["#7a4a1f", "#8a5a2a", "#6d3f1e"], "core-thesis": ["#1f4a63", "#2a3f6b", "#1b5560", "#34336a"], deconstraining: ["#5a2f63", "#46306d"], partnership: ["#7a2e2a", "#8a3b25", "#64232d", "#7d4a22"], interaction: ["#245540", "#2f6146", "#1f4a45"], experiments: ["#8a6a1f", "#7a5a22"], meta: ["#4a4a55"], cooperation: ["#23586e", "#2b4f7d"], directory: ["#5b5148", "#4d463f"] };
const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }, books = [];
const fit = (title, room) => { let n = 1, at = 0; for (const w of title.split(" ")) { if (at && at + w.length > room) { n++; at = 0; } at += w.length + 1; } return n; };
for (const shelf of document.querySelectorAll(".shelf")) {
  const id = shelf.id, plate = document.createElement("div"); plate.className = "plate"; const a = document.createElement("a"); a.href = "#" + id; a.textContent = shelf.querySelector("h2").textContent; plate.append(a); row.append(plate);
  shelf.querySelectorAll(".card").forEach((card) => {
    const title = card.querySelector(".card-title").textContent.trim(), h = hash(title), slot = document.createElement("div"), b = document.createElement("button"), s = document.createElement("span");
    slot.className = "slot"; b.type = "button"; b.className = "spine"; s.textContent = title; b.append(s); b.title = title; const c = CLOTH[id] || CLOTH.meta;
    // As tall as it is, how many lines does the title need? That's how thick the book is.
    const tall = 156 + (h >> 7) % 32, size = title.length > 34 ? 0.9 : 1, lines = Math.min(3, fit(title, (tall - 27) / (size * 8.3)));
    b.style.cssText = `--c:${c[h % c.length]};--w:${15 + lines * 16 + (h >> 4) % 5}px;--t:${tall}px;--s:${size}rem;--n:${lines};--ink:${["#f6e3bd", "#f3e6cf", "#ffd9a0"][(h >> 3) % 3]}`;
    b.addEventListener("click", () => take(card, b)); slot.append(b); row.append(slot); books.push({ b, card, text: new Set(terms(card.textContent)), href: (card.getAttribute("href") || "").replace(/\/$/, "") });
  });
}
document.querySelector(".hint").hidden = false;
function take(card, b) {
  leaf.style.setProperty("--c", b.style.getPropertyValue("--c")); leaf.querySelector(".page").replaceChildren(); const copy = document.createElement("div"); copy.className = "card"; copy.innerHTML = card.innerHTML; leaf.querySelector(".page").append(copy);
  const href = card.getAttribute("href"); if (href) { const a = document.createElement("a"); a.className = "open"; a.href = href; a.textContent = "Open it"; leaf.querySelector(".page").append(a); } dialog.showModal();
}
dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
// A link to a shelf opens it.
const openShelf = () => { const d = location.hash && document.getElementById(location.hash.slice(1)); if (d && d.tagName === "DETAILS") { d.open = true; d.scrollIntoView(); } }; addEventListener("hashchange", openShelf); openShelf();

// Search: the books that hold your words lean out, and the closest passages from the whole lab are read out underneath.
let bank = null, wait = null, asked = 0; const input = $("#q"), found = $("#found"), list = found.querySelector("ol");
async function getBank() { return (bank ||= (async () => { const [b, w, v] = await Promise.all([fetch("/raft/bank.json").then((r) => r.json()), fetch("/raft/words.json").then((r) => r.json()), fetch("/raft/words.bin").then((r) => r.arrayBuffer())]); return new Bank(b, new Meaning(w, new Int8Array(v))); })()); }
input.addEventListener("focus", getBank, { once: true });
async function look() {
  const cue = input.value.trim(), me = ++asked; if (cue.length < 2) { box.classList.remove("looking"); found.hidden = true; return; }
  const t = terms(cue); let hits = null; try { hits = (await getBank()).recall(cue, { take: 9 }); } catch (e) { hits = []; } if (me !== asked) return;
  const urls = new Set(hits.map((h) => h.page.url.replace(/\/$/, ""))); let any = 0;
  for (const k of books) { const hit = (t.length && t.every((x) => k.text.has(x))) || (k.href && urls.has(k.href)); k.b.classList.toggle("hit", !!hit); any += hit ? 1 : 0; } box.classList.toggle("looking", any > 0);
  list.replaceChildren(...hits.map((h) => { const li = document.createElement("li"), a = document.createElement("a"), q = document.createElement("q"), s = document.createElement("small"); a.href = door(h); q.textContent = h.text; const p = h.page; s.textContent = [p.title, p.date].filter(Boolean).join(", "); a.append(q, s); li.append(a); return li; }));
  found.querySelector("h2").textContent = hits.length ? "Closest to that" : "Nothing close to that yet. Try a plainer word."; found.hidden = false;
}
input.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(look, 260); }); $("#find").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(wait); look(); });
const first = new URLSearchParams(location.search).get("q"); if (first) { input.value = first; look(); }
