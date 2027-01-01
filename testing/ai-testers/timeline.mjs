/**
 * Builds the visual timeline for a day of AI testing: one self-contained HTML
 * page with every tester's screenshots in order, what they were thinking, and
 * the issues they reported.
 *
 *   node testing/ai-testers/timeline.mjs <day>   ->  state/timeline/day-N/index.html
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STATE = path.resolve(process.env.AI_TESTERS_STATE || path.join(HERE, 'state'));
const day = Number(process.argv[2] || fs.readFileSync(path.join(STATE, 'day.txt'), 'utf8').trim());
const personas = JSON.parse(fs.readFileSync(path.join(HERE, 'personas.json'), 'utf8'));
const dayDir = path.join(STATE, 'timeline', `day-${day}`);

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ACTION = {
  open: (a) => `Opened ${a[0]}`, click: (a) => `Tapped item ${a[0]}`, type: (a) => `Typed “${a.slice(1).join(' ')}”`,
  select: (a) => `Chose “${a.slice(1).join(' ')}”`, upload: (a) => `Uploaded ${a.slice(1).join(', ')}`,
  press: (a) => `Pressed ${a[0]}`, scroll: (a) => `Scrolled ${a[0] || 'down'}`, back: () => 'Went back',
  look: () => 'Looked at the screen', wait: () => 'Waited', shot: () => 'Took a screenshot',
};
const SEVERITY = { blocker: '#b42318', major: '#c4320a', minor: '#a15c07', polish: '#475467' };

async function thumb(file, mobile) {
  const buf = await sharp(path.join(STATE, 'timeline', file)).resize({ width: mobile ? 300 : 560, withoutEnlargement: true })
    .jpeg({ quality: 62 }).toBuffer().catch(() => null);
  return buf ? `data:image/jpeg;base64,${buf.toString('base64')}` : '';
}

const sections = [];
const nav = [];
for (const p of personas) {
  const logFile = path.join(dayDir, `${p.id}.jsonl`);
  if (!fs.existsSync(logFile)) continue;
  const steps = fs.readFileSync(logFile, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const fbFile = path.join(STATE, 'personas', p.id, `day-${day}.json`);
  const fb = fs.existsSync(fbFile) ? JSON.parse(fs.readFileSync(fbFile, 'utf8')) : null;
  const mobile = p.device !== 'laptop';
  const cards = [];
  for (const [i, s] of steps.entries()) {
    const src = await thumb(s.shot, mobile);
    cards.push(`<figure class="step">
      ${s.thought ? `<blockquote>“${esc(s.thought)}”</blockquote>` : ''}
      <img loading="lazy" src="${src}" alt="Step ${i + 1}: ${esc(s.url)}">
      <figcaption><b>${i + 1}.</b> ${esc((ACTION[s.cmd] || ((a) => s.cmd + ' ' + a.join(' ')))(s.args || []))} <span>${esc(s.url)} · ${new Date(s.time).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' })}</span></figcaption>
    </figure>`);
  }
  const issues = (fb?.issues || []).map((it) => `<li><span class="sev" style="background:${SEVERITY[it.severity] || '#475467'}">${esc(it.severity)}</span> <b>${esc(it.title)}</b> <code>${esc(it.page)}</code><br>${esc(it.what_happened)}${it.expected ? `<br><i>Expected:</i> ${esc(it.expected)}` : ''}</li>`).join('');
  nav.push(`<a href="#${p.id}">${esc(p.name.replace(/^Mrs /, ''))}${fb ? ` <small>${'★'.repeat(fb.mood || 0)}</small>` : ''}</a>`);
  sections.push(`<section id="${p.id}">
    <header>
      <h2>${esc(p.name)} <small>${p.role === 'student' ? 'Student' : 'Landlord'} · ${esc(p.school.replace(/ \(.*\)/, ''))} · ${mobile ? 'phone' : 'laptop'}${p.slowNetwork ? ', slow data' : ''}</small></h2>
      ${fb ? `<p class="summary">${esc(fb.summary)} <span class="mood">Mood ${fb.mood}/5</span></p>
      ${fb.quote ? `<p class="quote">“${esc(fb.quote)}”</p>` : ''}
      <div class="cols">
        ${fb.did?.length ? `<div><h3>Managed to</h3><ul>${fb.did.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div>` : ''}
        ${fb.could_not?.length ? `<div><h3>Couldn't</h3><ul>${fb.could_not.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div>` : ''}
        ${fb.liked?.length ? `<div><h3>Liked</h3><ul>${fb.liked.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div>` : ''}
      </div>
      ${issues ? `<h3>Problems found</h3><ul class="issues">${issues}</ul>` : ''}` : '<p class="summary">Still testing…</p>'}
    </header>
    <div class="strip ${mobile ? 'mobile' : 'laptop'}">${cards.join('')}</div>
  </section>`);
}

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lodger AI testers · Day ${day}</title>
<meta name="claude:search" content="A visual replay of one day of an AI user test of a student-housing website. Each tester's screenshots run in order in a sideways strip, with their thoughts above each screen, plus their mood, what they managed, and the problems they reported. Similar to a usability-test highlight reel or session replay."><style>
:root{--ink:#101828;--muted:#475467;--line:#e4e7ec;--bg:#f9fafb;--accent:#0e7a5f}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);background:var(--bg)}
.top{position:sticky;top:0;z-index:2;background:#fff;border-bottom:1px solid var(--line);padding:12px 20px}
.top h1{margin:0 0 6px;font-size:18px}.top nav{display:flex;gap:6px;flex-wrap:wrap}
.top nav a{padding:4px 10px;border:1px solid var(--line);border-radius:999px;color:var(--ink);text-decoration:none;font-size:13px}
.top nav a small{color:#d4a20c}
main{max-width:1400px;margin:0 auto;padding:20px}section{background:#fff;border:1px solid var(--line);border-radius:14px;margin-bottom:28px;overflow:hidden}
header{padding:18px 20px;border-bottom:1px solid var(--line)}h2{margin:0;font-size:20px}h2 small{font-weight:400;color:var(--muted);font-size:14px}
h3{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:14px 0 4px}
.summary{margin:6px 0}.mood{margin-left:8px;padding:2px 8px;border-radius:999px;background:#ecfdf3;color:var(--accent);font-size:12px;font-weight:600}
.quote{margin:6px 0;font-style:italic;color:var(--muted)}.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
ul{margin:0;padding-left:18px}.issues{list-style:none;padding:0}.issues li{padding:8px 0;border-top:1px solid var(--line)}
.sev{display:inline-block;color:#fff;font-size:11px;font-weight:700;text-transform:uppercase;padding:1px 7px;border-radius:5px}
code{font-size:12px;color:var(--muted)}
.strip{display:flex;gap:14px;overflow-x:auto;padding:18px 20px;scroll-snap-type:x proximity;background:#f2f4f7}
.step{margin:0;flex:0 0 auto;scroll-snap-align:start;display:flex;flex-direction:column;gap:6px}
.mobile .step{width:220px}.laptop .step{width:420px}
.step img{width:100%;border-radius:10px;border:1px solid var(--line);background:#fff;box-shadow:0 1px 2px rgba(16,24,40,.06)}
.step blockquote{margin:0;padding:8px 10px;background:#fff;border-left:3px solid var(--accent);border-radius:6px;font-size:13px}
figcaption{font-size:12.5px}figcaption span{display:block;color:var(--muted)}
</style></head><body>
<div class="top"><h1>Lodger AI testers · Day ${day} of 10</h1><nav>${nav.join('')}</nav></div>
<main>${sections.join('') || '<p>No testers have run yet today.</p>'}</main></body></html>`;
fs.writeFileSync(path.join(dayDir, 'index.html'), html);
console.log(`Timeline for day ${day}: ${path.join(dayDir, 'index.html')} (${(html.length / 1024 / 1024).toFixed(1)} MB)`);
