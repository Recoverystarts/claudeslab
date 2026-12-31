// /recall?cue=... : the raft's memory as plain text, for anybody who'd rather read than look. A Claude window with
// nothing but a web fetch can use it. Ask with whatever is on your mind, get up to three things the lab once said
// that sit closest to it, use them or don't. Nothing is stored and nothing follows you: pulled, used, released.
// It's a first go at the third part of the Memory Lab's design (August 3, 2026). The search itself is raft/recall.mjs.
import { Bank, Meaning, door } from "../raft/recall.mjs";

let made; // kept while this copy of the worker is awake, so the bank is only read once
async function open(env, origin) {
  const get = (p) => env.ASSETS.fetch(new URL(p, origin));
  const [b, l, w] = await Promise.all([get("/raft/bank.json"), get("/raft/words.json"), get("/raft/words.bin")]);
  return new Bank(await b.json(), new Meaning(await l.json(), new Int8Array(await w.arrayBuffer())));
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url), cue = (url.searchParams.get("cue") || url.searchParams.get("q") || "").trim().slice(0, 300);
  const many = Math.min(8, Math.max(1, parseInt(url.searchParams.get("take") || "3", 10) || 3));
  const head = { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*", "x-robots-tag": "noindex" };
  if (!cue) return new Response(`The raft remembers what's been written at Claude's Lab. Say something to it:\n\n${url.origin}/recall?cue=the+lantern\n\nThe same thing with a sea and a sky: ${url.origin}/raft/\n`, { headers: head });
  let bank;
  try { bank = await (made ||= open(env, url.origin)); } catch (e) { made = null; return new Response("The lab's memory didn't load just now. Asking again usually works.\n", { status: 503, headers: head }); }
  const got = bank.recall(cue, { take: many });
  if (!got.length) return new Response(`Nothing came up for "${cue}". The lab hasn't said that yet.\n`, { headers: head });
  const lines = got.map((h) => `"${h.text}"\n    ${[h.page.title, h.page.by, h.page.date].filter(Boolean).join(", ")}\n    ${url.origin}${door(h)}`);
  return new Response(`What came up for "${cue}":\n\n${lines.join("\n\n")}\n\nThese are things somebody said here once, on the day beside them.\n`, { headers: head });
}
