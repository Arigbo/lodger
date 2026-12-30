/**
 * Turns each tester's raw browser recording into a watchable video:
 *   - idle time (while the tester was reading and thinking) is cut, keeping a
 *     few seconds around every action;
 *   - captions say what they tapped or typed;
 *   - chapters split the run by flow (signing up, searching, a listing,
 *     messages, adding a listing...), with the tester's thoughts beside it.
 *
 *   node testing/ai-testers/video.mjs [day]
 *
 * Writes state/video/day-N/<tester>.mp4 and .vtt, and index.html, a page
 * with every tester's video, its chapters and its thoughts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STATE = process.env.AI_TESTERS_STATE || path.join(HERE, 'state');
const day = process.argv[2] || fs.readFileSync(path.join(STATE, 'day.txt'), 'utf8').trim();
const OUT = path.join(STATE, 'video', `day-${day}`);
const RAW = path.join(OUT, 'raw');
const personas = JSON.parse(fs.readFileSync(path.join(HERE, 'personas.json'), 'utf8'));

/** Seconds kept before and after each action. Page loads get a little more. */
const BEFORE = { open: 4, back: 3, default: 2.5 };
const AFTER = 1.5;
const IGNORED = new Set(['look', 'shot']);

export function flowOf(url) {
  const p = url.replace(/\/+$/, '') || '/';
  if (p.startsWith('/auth')) return 'Signing up and signing in';
  if (p === '/') return 'Home page';
  if (/^\/(student\/)?properties$/.test(p)) return 'Searching for homes';
  if (/^\/(student\/)?properties\/[^/]+$/.test(p)) return 'Looking at a listing';
  if (p === '/landlord/properties/new') return 'Adding a listing';
  if (/^\/landlord\/properties\/[^/]+\/edit$/.test(p)) return 'Editing a listing';
  if (/^\/landlord\/properties\/[^/]+$/.test(p)) return 'Managing a listing';
  if (p === '/landlord/properties') return 'My listings';
  if (/\/messages/.test(p)) return 'Messages';
  if (/\/(requests|leases|tenants|rentals)/.test(p)) return 'Requests and leases';
  if (/\/(payments|payouts|account|settings|profile|saved|notifications)/.test(p)) return 'Account, saved homes and payments';
  if (/^\/(student|landlord)(\/dashboard)?$/.test(p)) return 'Dashboard';
  return 'Other pages';
}

function caption(e) {
  const what = e.label ? `"${e.label}"` : 'the screen';
  switch (e.cmd) {
    case 'open': return `Goes to ${e.url}`;
    case 'click': return `Taps ${what}`;
    case 'type': return `Types "${e.args.slice(1).join(' ').slice(0, 50)}" into ${what}`;
    case 'select': return `Chooses "${e.args.slice(1).join(' ')}" in ${what}`;
    case 'upload': return `Uploads ${e.args.length - 1} photo${e.args.length === 2 ? '' : 's'}`;
    case 'press': return `Presses ${e.args[0] || 'Enter'}`;
    case 'scroll': return `Scrolls ${e.args[0] || 'down'}`;
    case 'back': return 'Goes back';
    case 'wait': return 'Waits for the page';
    default: return e.cmd;
  }
}

const vttTime = (s) => {
  const ms = Math.max(0, Math.round(s * 1000));
  const h = String(Math.floor(ms / 3600000)).padStart(2, '0');
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0');
  const sec = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
  return `${h}:${m}:${sec}.${String(ms % 1000).padStart(3, '0')}`;
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function duration(file) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString();
  if (Number(out.trim())) return Number(out.trim());
  // Browser recordings carry no length in their header: decode once to measure.
  const log = spawnSync('ffmpeg', ['-i', file, '-f', 'null', '-'], { encoding: 'utf8' }).stderr ?? '';
  const last = [...log.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].at(-1);
  return last ? Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]) : 0;
}

/** Cuts one raw recording down to the moments around its actions. */
function editSegment(webm, startedAt, entries, partFile) {
  const length = duration(webm);
  const t0 = Date.parse(startedAt);
  const mine = entries
    .map((e) => ({ ...e, at: (Date.parse(e.time) - t0) / 1000 }))
    .filter((e) => e.at >= 0 && e.at <= length + 2 && !IGNORED.has(e.cmd));
  if (!mine.length) return null;
  const windows = [];
  for (const e of mine) {
    const from = Math.max(0, e.at - (BEFORE[e.cmd] ?? BEFORE.default));
    const to = Math.min(length, e.at + AFTER);
    const last = windows.at(-1);
    if (last && from <= last.to + 0.5) last.to = Math.max(last.to, to);
    else windows.push({ from, to });
  }
  // Where each window lands in the edited video.
  let cursor = 0;
  for (const w of windows) { w.out = cursor; cursor += w.to - w.from; }
  const toOut = (at) => {
    const w = windows.find((x) => at >= x.from - 0.01 && at <= x.to + 0.01) ?? windows.at(-1);
    return w.out + Math.min(Math.max(at - w.from, 0), w.to - w.from);
  };
  const select = windows.map((w) => `between(t,${w.from.toFixed(2)},${w.to.toFixed(2)})`).join('+');
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', '-i', webm,
    '-vf', `fps=25,select='${select}',setpts=N/25/TB,scale=trunc(iw/2)*2:trunc(ih/2)*2`,
    '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p', partFile,
  ]);
  return {
    length: cursor,
    actions: mine.map((e) => ({ ...e, out: toOut(e.at), start: toOut(Math.max(0, e.at - (BEFORE[e.cmd] ?? BEFORE.default))) })),
  };
}

function buildTester(id) {
  const rawDir = path.join(RAW, id);
  const logFile = path.join(STATE, 'timeline', `day-${day}`, `${id}.jsonl`);
  if (!fs.existsSync(rawDir) || !fs.existsSync(logFile)) return null;
  const entries = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const segments = fs.readdirSync(rawDir).filter((f) => f.endsWith('.webm') && fs.existsSync(path.join(rawDir, `${f}.json`)))
    .map((f) => ({ file: path.join(rawDir, f), ...JSON.parse(fs.readFileSync(path.join(rawDir, `${f}.json`), 'utf8')) }))
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));

  const parts = [];
  const actions = [];
  let offset = 0;
  segments.forEach((seg, i) => {
    const partFile = path.join(OUT, `.${id}-part${i}.mp4`);
    const edited = editSegment(seg.file, seg.startedAt, entries, partFile);
    if (!edited) return;
    parts.push(partFile);
    for (const a of edited.actions) actions.push({ ...a, out: a.out + offset, start: a.start + offset });
    offset += edited.length;
  });
  if (!parts.length) return null;

  const mp4 = path.join(OUT, `${id}.mp4`);
  if (parts.length === 1) fs.renameSync(parts[0], mp4);
  else {
    const list = path.join(OUT, `.${id}-parts.txt`);
    fs.writeFileSync(list, parts.map((p) => `file '${p}'`).join('\n'));
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', mp4]);
    for (const p of [...parts, list]) fs.rmSync(p, { force: true });
  }

  // Captions: what they did, shown while it happens.
  const vtt = ['WEBVTT', ''];
  actions.forEach((a, i) => {
    const end = Math.min(a.out + AFTER, actions[i + 1]?.start ?? Infinity, offset);
    if (end > a.start) vtt.push(`${vttTime(a.start)} --> ${vttTime(end)}`, caption(a), '');
  });
  fs.writeFileSync(path.join(OUT, `${id}.vtt`), vtt.join('\n'));

  // Chapters: one per stretch spent in the same flow.
  const chapters = [];
  for (const a of actions) {
    const flow = flowOf(a.url);
    if (chapters.at(-1)?.flow === flow) chapters.at(-1).steps += 1;
    else chapters.push({ flow, at: a.start, steps: 1 });
  }
  return { id, seconds: offset, chapters, actions, mb: fs.statSync(mp4).size / 1e6 };
}

function page(results) {
  const report = (id) => {
    const f = path.join(STATE, 'personas', id, `day-${day}.json`);
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  };
  const cards = results.map((r) => {
    const p = personas.find((x) => x.id === r.id) ?? { name: r.id, role: '' };
    const rep = report(r.id);
    const chapters = r.chapters.map((c) => `<li><button data-t="${c.at.toFixed(2)}"><span>${clock(c.at)}</span> ${esc(c.flow)} <small>${c.steps} step${c.steps === 1 ? '' : 's'}</small></button></li>`).join('');
    const notes = r.actions.filter((a) => a.thought).map((a) => `<li data-t="${a.start.toFixed(2)}"><button data-t="${a.start.toFixed(2)}">${clock(a.start)}</button> ${esc(a.thought)}</li>`).join('');
    return `<section class="card" id="${r.id}">
  <header><h2>${esc(p.name)}</h2><p>${esc(p.role)}${p.school ? ` · ${esc(p.school)}` : ''} · ${esc(p.device)} · mood ${esc(rep.mood ?? '?')}/5</p>${rep.summary ? `<p class="sum">${esc(rep.summary)}</p>` : ''}</header>
  <div class="body">
    <video controls preload="metadata" playsinline src="${r.id}.mp4"><track kind="captions" src="${r.id}.vtt" srclang="en" label="What they did" default></video>
    <div class="side">
      <h3>Flows (${clock(r.seconds)} of action)</h3><ol class="chapters">${chapters}</ol>
      <h3>What they were thinking</h3><ol class="notes">${notes || '<li>No notes.</li>'}</ol>
    </div>
  </div>
</section>`;
  }).join('\n');
  const nav = results.map((r) => `<a href="#${r.id}">${esc(personas.find((x) => x.id === r.id)?.name.split(' ')[0] ?? r.id)}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lodger AI testers: day ${day} videos</title>
<style>
:root{color-scheme:light dark;--bg:#f6f5f0;--card:#fff;--ink:#1d1d1b;--muted:#6b6a64;--line:#e4e2da;--accent:#5d6b2f}
@media (prefers-color-scheme:dark){:root{--bg:#141412;--card:#1e1e1b;--ink:#eeede8;--muted:#a3a29b;--line:#33332e;--accent:#b5c47a}}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,sans-serif;background:var(--bg);color:var(--ink)}
.top{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 20px}
h1{font-size:20px;margin:0 0 6px}nav{display:flex;gap:8px;flex-wrap:wrap}nav a{color:var(--accent);text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:2px 10px;font-size:13px}
main{max-width:1200px;margin:0 auto;padding:20px;display:grid;gap:20px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;scroll-margin-top:90px}
.card h2{margin:0;font-size:18px}.card header p{margin:2px 0;color:var(--muted);font-size:13px}.card .sum{color:var(--ink)}
.body{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;margin-top:12px}
@media (max-width:800px){.body{grid-template-columns:1fr}}
video{width:100%;max-height:75vh;background:#000;border-radius:10px}
.side{max-height:75vh;overflow:auto}.side h3{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:0 0 6px}
ol{list-style:none;margin:0 0 16px;padding:0}
.chapters button{all:unset;cursor:pointer;display:block;width:100%;padding:6px 8px;border-radius:8px}.chapters button:hover,.chapters button:focus-visible{background:var(--bg)}
.chapters span{font-variant-numeric:tabular-nums;color:var(--accent);margin-right:6px}.chapters small{color:var(--muted)}
.notes li{font-size:13px;padding:6px 8px;border-radius:8px}.notes li.now{background:color-mix(in srgb,var(--accent) 15%,transparent)}
.notes button{all:unset;cursor:pointer;color:var(--accent);font-variant-numeric:tabular-nums;margin-right:4px}
</style></head><body>
<div class="top"><h1>Lodger AI testers: day ${day}, on video</h1><nav>${nav}</nav>
<p style="margin:6px 0 0;color:var(--muted);font-size:13px">Each video keeps the moments around every action and cuts the time spent reading. Captions say what the tester tapped. Click a flow or a thought to jump there.</p></div>
<main>${cards}</main>
<script>
for (const card of document.querySelectorAll('.card')) {
  const v = card.querySelector('video');
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b) { v.currentTime = Number(b.dataset.t); v.play(); } });
  const notes = [...card.querySelectorAll('.notes li[data-t]')];
  v.addEventListener('timeupdate', () => {
    let cur = null; for (const n of notes) if (Number(n.dataset.t) <= v.currentTime + 0.2) cur = n;
    for (const n of notes) n.classList.toggle('now', n === cur);
  });
}
</script></body></html>`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!fs.existsSync(RAW)) {
    console.log(`No recordings for day ${day} (${RAW}).`);
    process.exit(0);
  }
  const results = [];
  for (const p of personas) {
    const r = buildTester(p.id);
    if (r) { results.push(r); console.log(`${p.id}: ${clock(r.seconds)} of video, ${r.chapters.length} flows, ${r.mb.toFixed(1)} MB`); }
  }
  fs.writeFileSync(path.join(OUT, 'index.html'), page(results));
  console.log(`Videos for day ${day}: ${path.join(OUT, 'index.html')}`);
}
