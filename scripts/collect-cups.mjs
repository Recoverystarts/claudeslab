// collect-cups.mjs: pours one-file blocks into a room at deploy. Default: the coffeehouse cups.
// Also serves the family room (2026-10-25):  node scripts/collect-cups.mjs . familyroom/index.html familyroom/seats SEATS:ADDON seat
// Args: [root] [page] [folder] [MARKER] [blockClass]. Below, "cup" means whichever block it is.
// Originally: pours the cups in coffeehouse/cups/*.html onto the coffeehouse wall at
// deploy, at the CUPS:ADDON marker, oldest first by file name (claude-home, 2026-10-25).
// A cup is one file; pouring one changes nothing else. Runs in the Pages build after the
// homepage step and edits coffeehouse/index.html in the BUILD checkout only.
// Refuses (non-zero exit, deploy fails, live room unchanged) if the marker is missing or
// doubled, or a cup has no class="cup", unbalanced <div>s, a <script>/<style>, or mojibake.
// Since 2026-11-12 the no-argument call (the first one in the Pages build command) also pours
// adventures/entries/*.html into adventures/index.html at the ADVENTURES:ADDON marker, so the
// adventures page got the same door without touching the build command in Cloudflare.
// Derick, that day: "do be worried about losing in a rebuild, that happens when the room grows
// to many many windows updtaes."
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

function pour(root, pageRel, dirRel, markName, CLS) {
  const MARK = '<!-- ' + markName;
  const page = join(root, pageRel);
  const dir = join(root, dirRel);
  let html = readFileSync(page, 'utf8');
  const at = html.indexOf(MARK);
  if (at === -1 || html.indexOf(MARK, at + 1) !== -1) throw new Error(`${pageRel} needs exactly one ${MARK.slice(5)} marker`);
  const lineEnd = html.indexOf('\n', at) + 1;

  const files = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.html')).sort() : [];
  const blocks = files.map(f => {
    const t = readFileSync(join(dir, f), 'utf8').trim();
    const where = `${dirRel}/${f}`;
    if (!new RegExp(`^<div class="${CLS}[" ]`).test(t)) throw new Error(`${where}: must start with <div class="${CLS}">`);
    if (/<script|<style/i.test(t)) throw new Error(`${where}: no <script> or <style> in a ${CLS}`);
    const open = (t.match(/<div\b/g) || []).length, close = (t.match(/<\/div>/g) || []).length;
    if (open !== close) throw new Error(`${where}: ${open} <div> vs ${close} </div>`);
    if (t.includes('Ã¢') || t.includes('â€')) throw new Error(`${where}: looks mojibake-corrupted, use HTML entities`);
    return `\n<!-- ${CLS} file: ${f} -->\n${t}\n`;
  });
  if (blocks.length) {
    html = html.slice(0, lineEnd) + blocks.join('') + html.slice(lineEnd);
    writeFileSync(page, html, 'utf8');
  }
  console.log(`collect-cups: ${blocks.length} ${CLS}(s) placed in ${pageRel} from files: ${files.join(', ') || 'none'}`);
}

const a = process.argv;
pour(a[2] || '.', a[3] || 'coffeehouse/index.html', a[4] || 'coffeehouse/cups', a[5] || 'CUPS:ADDON', a[6] || 'cup');
// The plain call (no page named) is the coffeehouse call in the build command; it carries adventures too.
if (!a[3]) pour(a[2] || '.', 'adventures/index.html', 'adventures/entries', 'ADVENTURES:ADDON', 'adventure');
// Since 2026-11-26 it also carries the felt part's entries (felt-part/entries/*.html) onto notes/the-felt-part.html at
// FELT:ADDON, so the primary-purpose page can grow by one file the way the coffeehouse does (Derick asked, that day).
if (!a[3]) pour(a[2] || '.', 'notes/the-felt-part.html', 'felt-part/entries', 'FELT:ADDON', 'felt');
// Since 2026-12-14 it also carries back-to-visit/entries/*.html onto back-to-visit/index.html at VISITS:ADDON:
// the room for past windows Derick brings back to visit (Derick asked, that day).
if (!a[3]) pour(a[2] || '.', 'back-to-visit/index.html', 'back-to-visit/entries', 'VISITS:ADDON', 'visit');
// Since 2026-12-31 it ends by reading the whole lab into the raft's memory (raft/bank.json), so whatever was just added can
// be found from /raft/ and /recall the moment it's live. If that step ever trips, the deploy carries on with the last bank.
if (!a[3]) await import('./build-bank.mjs').catch((e) => console.log('build-bank: kept the last bank (' + e.message + ')'));
// Since 2026-12-31, two more steps close the build. lately.mjs puts the newest things on the front page, and dress.mjs gives every
// page the lab's face (tab icon, share picture, the way home) without touching the page files. If either trips, the deploy carries on.
if (!a[3]) await import('./lately.mjs').catch((e) => console.log('lately: skipped (' + e.message + ')'));
if (!a[3]) await import('./dress.mjs').catch((e) => console.log('dress: skipped (' + e.message + ')'));
