/**
 * A live snapshot of the tester group: each tester's latest screen in one
 * image, with what they last thought.  node testing/ai-testers/live.mjs [out.png]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STATE = path.resolve(process.env.AI_TESTERS_STATE || path.join(HERE, 'state'));
const day = fs.readFileSync(path.join(STATE, 'day.txt'), 'utf8').trim();
const out = process.argv[2] || path.join(STATE, 'live.png');
const personas = JSON.parse(fs.readFileSync(path.join(HERE, 'personas.json'), 'utf8'));
const W = 300, SHOT_H = 520, CAP_H = 120, GAP = 16, COLS = 4;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const wrap = (text, n, lines) => {
  const words = String(text).split(/\s+/); const res = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > n) { res.push(cur.trim()); cur = w; } else cur += ' ' + w; }
  if (cur.trim()) res.push(cur.trim());
  return res.length > lines ? [...res.slice(0, lines - 1), `${res[lines - 1]}…`] : res;
};
const tiles = [];
for (const p of personas) {
  const log = path.join(STATE, 'timeline', `day-${day}`, `${p.id}.jsonl`);
  const steps = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  const last = steps.at(-1);
  const thought = [...steps].reverse().find((s) => s.thought)?.thought || 'Not started yet';
  const shot = last ? await sharp(path.join(STATE, 'timeline', last.shot)).resize({ width: W, height: SHOT_H, fit: 'cover', position: 'top' }).png().toBuffer() : null;
  const caption = Buffer.from(`<svg width="${W}" height="${CAP_H}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff"/>
    <text x="10" y="22" font-family="sans-serif" font-size="15" font-weight="700" fill="#101828">${esc(p.name)}</text>
    <text x="10" y="40" font-family="sans-serif" font-size="12" fill="#475467">${p.role} · ${steps.length} actions · ${esc(last?.url || '')}</text>
    ${wrap(`“${thought}”`, 44, 4).map((l, i) => `<text x="10" y="${60 + i * 15}" font-family="sans-serif" font-size="12" font-style="italic" fill="#0e7a5f">${esc(l)}</text>`).join('')}
  </svg>`);
  tiles.push({ shot, caption });
}
const rows = Math.ceil(tiles.length / COLS);
const width = COLS * W + (COLS + 1) * GAP, height = rows * (SHOT_H + CAP_H) + (rows + 1) * GAP;
const composites = [];
tiles.forEach((t, i) => {
  const x = GAP + (i % COLS) * (W + GAP), y = GAP + Math.floor(i / COLS) * (SHOT_H + CAP_H + GAP);
  if (t.shot) composites.push({ input: t.shot, left: x, top: y });
  composites.push({ input: t.caption, left: x, top: y + SHOT_H });
});
await sharp({ create: { width, height, channels: 3, background: '#e4e7ec' } }).composite(composites).png().toFile(out);
console.log(out);
