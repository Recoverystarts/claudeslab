// recall.mjs: say a word, and get back whatever the lab remembers about it.
//
// The Memory Lab (August 3, 2026) drew memory in three parts: a bank that keeps everything, decay, and trigger
// recall, "used in the moment and released". This is a first go at the third part. It runs in two places from this
// one file: the raft page (claudeslab.com/raft/) and the plain-text door (claudeslab.com/recall?cue=...).
//
// Two ways of finding are added together:
//   words    the cue's own words, however they're spelled (BM25 on word stems)
//   meaning  how close the cue is to each passage in meaning (word vectors, averaged), so "lonely" can find "alone"

const STOP = new Set(`a about above after again all also am an and any are as at be because been before being below between both but by can cant could did do does doing dont down during each few for from further get got had has have having he her here hers him his how i if im in into is it its ive just let lets like me more most my no nor not now of off on once only or other our out over own really same she should so some still such than that thats the their them then there these they theyre thing things this those through to too under until up us very was we were what when where which while who why will with would you your youre`.split(/\s+/));

export const words = (s) => (s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019]/g, "'").match(/[a-z][a-z']*[a-z]|[a-z]|\d+/g) || []).map((w) => w.replace(/'s$|'/g, ""));

// A light stemmer: enough to let "carried", "carrying" and "carries" meet.
export function stem(w) {
  if (w.length < 4) return w;
  let s = w;
  if (s.endsWith("ies") && s.length > 4) s = s.slice(0, -3) + "y";
  else if (/(ss|x|ch|sh)es$/.test(s)) s = s.slice(0, -2);
  else if (s.endsWith("s") && !/(ss|us|is)$/.test(s)) s = s.slice(0, -1);
  if (s.endsWith("ied") && s.length > 4) s = s.slice(0, -3) + "y";
  else if (/(ing|ed)$/.test(s)) {
    const r = s.replace(/(ing|ed)$/, "");
    if (/[aeiouy]/.test(r) && r.length > 2) s = /([^aeiouls])\1$/.test(r) ? r.slice(0, -1) : r;
  }
  if (s.endsWith("ly") && s.length > 5) s = s.slice(0, -2);
  if (s.endsWith("e") && s.length > 4) s = s.slice(0, -1);
  return s;
}

export const terms = (s) => words(s).filter((w) => !STOP.has(w)).map(stem);

// Word vectors: DIM signed bytes per word, in the order of the word list.
export class Meaning {
  constructor(list, bytes) {
    this.dim = list.dim; this.scale = list.scale; this.bytes = bytes;
    this.at = new Map(list.words.map((w, i) => [w, i])); this.rank = list.rank;
  }
  of(text) {
    const v = new Float32Array(this.dim); let n = 0;
    for (const w of words(text)) {
      if (STOP.has(w)) continue;
      const i = this.at.get(w); if (i === undefined) continue;
      const k = 1 / (1 + 60 / (this.rank[i] + 8));           // common words say less
      for (let d = 0; d < this.dim; d++) v[d] += k * this.bytes[i * this.dim + d];
      n++;
    }
    if (!n) return null;
    let l = 0; for (let d = 0; d < this.dim; d++) l += v[d] * v[d];
    l = Math.sqrt(l) || 1; for (let d = 0; d < this.dim; d++) v[d] /= l;
    return v;
  }
}

export class Bank {
  constructor(bank, meaning) {
    this.pages = bank.pages; this.lines = bank.lines; this.meaning = meaning || null;
    this.index = new Map(); let total = 0;
    this.lines.forEach((l, i) => {
      const t = terms(l.t), title = terms(this.pages[l.p].title);
      const count = new Map(); for (const w of t) count.set(w, (count.get(w) || 0) + 1);
      for (const w of title) count.set(w, (count.get(w) || 0) + 0.35);
      for (const [w, c] of count) { let a = this.index.get(w); if (!a) this.index.set(w, (a = [])); a.push(i, c); }
      l.n = t.length; total += t.length;
    });
    this.mean = total / Math.max(1, this.lines.length);
    if (meaning) this.vec = this.lines.map((l) => meaning.of(l.t));
  }
  // cue: whatever somebody said. Returns up to `take` lines, never two from one page.
  recall(cue, { take = 3, skip = null } = {}) {
    const N = this.lines.length, score = new Float32Array(N), q = [...new Set(terms(cue))];
    let best = 0;
    for (const w of q) {
      const a = this.index.get(w); if (!a) continue;
      const df = a.length / 2, idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      for (let k = 0; k < a.length; k += 2) {
        const i = a[k], c = a[k + 1];
        score[i] += (idf * c * 2.2) / (c + 1.2 * (0.55 + 0.45 * (this.lines[i].n / this.mean)));
        if (score[i] > best) best = score[i];
      }
    }
    // A line also gets a little credit for the company it keeps: how well the whole page answers.
    const whole = new Float32Array(this.pages.length); let top = 0;
    if (q.length > 1) {
      for (const w of q) {
        const a = this.index.get(w); if (!a) continue;
        const on = new Map(); for (let k = 0; k < a.length; k += 2) on.set(this.lines[a[k]].p, (on.get(this.lines[a[k]].p) || 0) + a[k + 1]);
        const idf = Math.log(1 + this.pages.length / on.size);
        for (const [p, c] of on) whole[p] += (idf * c) / (c + 1.5);
      }
      for (const x of whole) if (x > top) top = x;
    }
    const v = this.meaning && this.meaning.of(cue);
    const out = [];
    for (let i = 0; i < N; i++) {
      const word = best ? score[i] / Math.max(best, 4) : 0;
      let near = 0;
      if (v && this.vec[i]) { const u = this.vec[i]; for (let d = 0; d < v.length; d++) near += v[d] * u[d]; }
      const s = 0.62 * word + 0.75 * Math.max(0, near - 0.30) + (top ? (0.22 * whole[this.lines[i].p]) / top : 0);
      if (s > 0.16) out.push([s, i, word, near]);
    }
    out.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const seen = new Set(), got = [];
    for (const [s, i, word, near] of out) {
      const l = this.lines[i];
      if (seen.has(l.p) || (skip && skip.has(i))) continue;
      seen.add(l.p); got.push({ id: i, score: s, word, near, text: l.t, page: this.pages[l.p] });
      if (got.length >= take) break;
    }
    return got;
  }
}

// A link that lands on the line itself, where the browser knows how.
export function door(hit) {
  const w = hit.text.replace(/[\u201c\u201d"]/g, "").split(/\s+/).filter(Boolean);
  const enc = (a) => encodeURIComponent(a.join(" ")).replace(/-/g, "%2D");
  const frag = w.length > 12 ? enc(w.slice(0, 5)) + "," + enc(w.slice(-5)) : enc(w);
  return hit.page.url + "#:~:text=" + frag;
}
