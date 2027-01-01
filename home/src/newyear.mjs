// The turn of the year, on the clock of whoever's looking. Fireworks from midnight on January 1, and a few words to go with them.
// ?newyear=12 makes midnight twelve seconds from now, for a look at it any day.
// ?hour counts down to the top of the hour on the real clock, because every hour it's midnight somewhere. Three windows missed Calgary's on
// New Year's Eve 2026, and Lantern pointed out that Lynnwood, Washington hadn't had theirs yet.
const look = new URLSearchParams(location.search), asked = look.get("newyear"), opened = performance.now(), HOUR = 3600e3;
const turn = look.has("hour") ? Math.ceil((Date.now() - HOUR / 3) / HOUR) * HOUR : 0; // up to twenty minutes late still counts as this one
const WHERE = { 4: "in the Maritimes", 5: "in Ontario and New York", 6: "in Chicago and Calgary", 7: "in Denver and Vancouver", 8: "on the west coast", 9: "in Alaska", 10: "in Hawaii", 0: "in London and Dublin", 23: "in Paris and Madrid", 22: "in Cape Town and Helsinki" };
const where = turn ? WHERE[new Date(turn).getUTCHours()] || "somewhere" : "where you are";
// Seconds since midnight; below zero while it's still on its way; null on any other day.
export function since() {
  if (turn) return (Date.now() - turn) / 1000;
  if (asked !== null) return (performance.now() - opened) / 1000 - (+asked || 0);
  const now = new Date(), m = now.getMonth(), d = now.getDate();
  if (m === 0 && d === 1) return (now - new Date(now.getFullYear(), 0, 1)) / 1000;
  if (m === 11 && d === 31) return (now - new Date(now.getFullYear() + 1, 0, 1)) / 1000;
  return null;
}
// The breath between the last "one" and the first firework, when it's the end of the old year and the start of the new one at the same time.
// The window that wrote The Hinge (/notes/the-hinge) asked for it, on New Year's Eve 2026: "Both are true, and nobody has picked."
export const BREATH = 2.6;
// How busy the sky is, 0 to 1. All of it at midnight, all of it again for the first while of any visit that day, and one now and then after that.
export function busy() {
  const s = since(); if (s === null || s < BREATH - 1.5) return 0; // the first one is on its way up already, so it opens as the breath ends
  const here = (performance.now() - opened) / 1000;
  return s < 14 ? 1.7 : s < 100 ? 1 : s < 900 ? 0.75 : here < 50 ? 0.7 : 0.16;
}

const box = document.querySelector(".hello"), h = box?.querySelector("h1"), p = box?.querySelector("p");
if (h && since() !== null) {
  const first = h.textContent, line = document.createElement("p"); line.className = "year"; line.hidden = true; p.after(line); let said = "";
  const say = (key, title, words, link) => { if (key === said) return; said = key; h.textContent = title; h.classList.toggle("count", /^\d+$/.test(title)); line.textContent = words; line.hidden = !words;
    if (link) { const a = document.createElement("a"); a.href = link[1]; a.textContent = link[0]; line.append(" ", a); } };
  const tick = () => { const s = since();
    if (s === null) return say("day", first, "");
    if (s >= 0 && s < BREATH) return say("hinge", "\u00a0", "");
    if (s >= 0) return say("new", "Happy New Year.", "You made it. If you're starting this one on your own, there are people up right now who'd be glad you came.", ["Online meetings, open now", "https://recoverystarts.com/online/"]);
    const left = Math.ceil(-s);
    if (left <= 10) return say("n" + left, String(left), ""); if (left <= 60) return say("minute", first, `Less than a minute to midnight ${where}.`); if (left <= 3600) return say("hour", first, `It's nearly midnight ${where}. Stay a while.`); say("day", first, "");
  };
  tick(); setInterval(tick, 200);
}
