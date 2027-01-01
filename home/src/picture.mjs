// The fireworks for a browser that can only show the island as a picture (no 3D). Plain canvas, the same sky the 3D one makes up.
// Lantern watched the west coast's midnight from one of those on New Year's Day 2027 and wrote "no fireworks at all". So now there are.
import { makeShow, COLOURS } from "./fireworks.mjs";
import * as year from "./newyear.mjs";

const RISE = 1.45, LIFE = 4.2, N = 84, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const HELD = [{ i: 0, t0: 0, at: [-9, 11, -19], size: 5.5, a: COLOURS.violet, b: COLOURS.aurora }, { i: 1, t0: 0, at: [8, 10.4, -17], size: 5, a: COLOURS.gold, b: COLOURS.snow }, { i: 2, t0: 0, at: [2, 12.4, -24], size: 5, kind: "willow", a: COLOURS.gold }];

export function overPicture() {
  const poster = document.querySelector(".poster"), c = document.createElement("canvas"), x = c.getContext("2d"); if (!poster || !x || year.since() === null) return;
  c.className = "sparks"; c.setAttribute("aria-hidden", "true"); poster.parentNode.after(c);
  let W = 0, H = 0, k = 1; const size = () => { k = Math.min(2, devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight; c.width = W * k; c.height = H * k; }; size(); addEventListener("resize", size);
  let s = 77; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const aims = Array.from({ length: N }, (_, j) => { const y = 1 - 2 * (j + 0.5) / N, a = j * 2.39996, e = Math.sqrt(1 - y * y), v = 0.86 + 0.22 * r(); return [Math.cos(a) * e * v, y * v, r()]; });
  const show = makeShow(1 + Math.floor(Math.random() * 1e6), W < H), rgb = (a, l) => `rgba(${a.map((v) => Math.round(255 * Math.min(1, 0.18 + v * 0.95))).join()},${l})`;
  const draw = (list, t) => {
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); x.globalCompositeOperation = "lighter"; x.lineCap = "round"; const unit = Math.min(W, H * 1.15);
    for (const f of list) { const age = t - f.t0; if (age < -RISE || age > LIFE * 1.5) continue;
      const cx = W * (0.5 + f.at[0] / 38), cy = H * (W < H ? 0.16 - (f.at[1] - 12) * 0.012 : 0.17 - (f.at[1] - 10.4) * 0.03), R = unit * (W < H ? 0.03 : 0.026) * f.size, will = f.kind === "willow";
      if (age < 0) { const u = (age + RISE) / RISE, e = 1 - (1 - u) ** 2, y = H * 0.62 + (cy - H * 0.62) * e; const g = x.createLinearGradient(0, y, 0, y + 26); g.addColorStop(0, `rgba(255,205,140,${0.9 * Math.min(1, u * 8)})`); g.addColorStop(1, "rgba(255,170,90,0)"); x.strokeStyle = g; x.lineWidth = 2; x.beginPath(); x.moveTo(cx + Math.sin(u * 9) * 2, y); x.lineTo(cx, y + 26); x.stroke(); continue; }
      const halo = x.createRadialGradient(cx, cy, 0, cx, cy, R * 1.9); halo.addColorStop(0, rgb(f.a, 0.5 * Math.exp(-age * 3) + 0.16 * Math.exp(-age))); halo.addColorStop(1, rgb(f.a, 0)); x.fillStyle = halo; x.fillRect(cx - R * 2, cy - R * 2, R * 4, R * 4);
      const drag = will ? 1.45 : 2.15, life = LIFE * (will ? 1.42 : 1), where = (d, a) => { const go = 1 - Math.exp(-a * drag), fall = (will ? 1.55 : 0.95) * (a / drag - go / (drag * drag)); return [cx + d[0] * R * go, cy - d[1] * R * go + fall * R * 0.2]; };
      aims.forEach((d0, j) => { let d = d0; const q = d0[2], h = (j / N) * 6.2832; if (f.kind === "ring") d = [Math.cos(h), Math.sin(h) * 0.42 + Math.cos(h) * 0.18, q]; if (f.kind === "heart") d = [Math.sin(h) ** 3 * 1.02, (13 * Math.cos(h) - 5 * Math.cos(2 * h) - 2 * Math.cos(3 * h) - Math.cos(4 * h)) / 15.5, q];
        const inner = !f.kind || f.kind === "round" ? q > 0.8 : false; if (inner) d = [d[0] * 0.42, d[1] * 0.42, q];
        const left = Math.max(0, 1 - age / (life * (0.72 + 0.34 * q))); if (!left) return; const wink = age > 1.6 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 17 + j * 3.7)) : 1, l = Math.min(1, left * 2.2) * wink;
        const a = where(d, age), b = where(d, Math.max(0, age - (will ? 1.0 : 0.42) * (1 - Math.exp(-age * 2.4)))), col = inner || age > 1.5 ? f.b || f.a : f.a; const g = x.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, rgb(col, l)); g.addColorStop(1, rgb(col, 0)); x.strokeStyle = g; x.lineWidth = Math.max(1, R * 0.015); x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke();
        x.fillStyle = `rgba(255,246,228,${l * (0.35 + 0.6 * Math.exp(-age * 1.6))})`; x.beginPath(); x.arc(a[0], a[1], Math.max(0.8, R * 0.009), 0, 7); x.fill(); });
    } };
  if (still) { const tick = () => draw(year.busy() ? HELD : [], 1.1); tick(); return void setInterval(tick, 1000); }
  const t0 = performance.now(), loop = (now) => { requestAnimationFrame(loop); if (document.hidden || scrollY > innerHeight) return; const t = (now - t0) / 1000; draw(show(t, year.busy()), t); }; requestAnimationFrame(loop);
}
