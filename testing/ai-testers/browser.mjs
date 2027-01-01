/**
 * Browser driver for the AI tester group. One long-running process holds a
 * real Chromium with a separate profile per tester; each tester then uses the
 * site step by step, the way a person would, through short commands.
 *
 *   node testing/ai-testers/browser.mjs serve                 # start the driver
 *   node testing/ai-testers/browser.mjs <tester> <command> [args]
 *
 * Commands (each prints what the tester now sees):
 *   open <path>             go to a page, e.g. open /properties
 *   look                    describe the screen again
 *   click <n>               click element [n] from the last description
 *   type <n> <text>         clear field [n] and type text
 *   select <n> <option>     choose an option in a dropdown [n]
 *   upload <n> <file>...    attach files from testing/ai-testers/assets
 *   press <key>             press a key, e.g. Enter, Escape, Tab
 *   scroll <up|down>        scroll the page
 *   back                    go back
 *   shot                    save a screenshot and print its path (open it to see the page)
 *   wait <ms>               wait, e.g. for something to load
 *   think <text>            note what you're thinking (shown beside your screens)
 *
 * Every action also saves a screenshot to the day's visual timeline
 * (state/timeline/day-N/<tester>.jsonl), and each tester's browser is recorded
 * on video (state/video/day-N/), so each run can be replayed. Videos are
 * written when the driver stops (down.sh), then video.mjs edits them.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STATE = process.env.AI_TESTERS_STATE || path.join(HERE, 'state');
const ASSETS = path.join(HERE, 'assets');
/** A tester's photo: from their own gallery (assets/<id>/) if they have one, else the shared one. */
function galleryFile(id, name) {
  const own = path.join(ASSETS, id, path.basename(name));
  return fs.existsSync(own) ? own : path.join(ASSETS, path.basename(name));
}
const PORT = Number(process.env.AI_TESTERS_DRIVER_PORT || 4555);
const BASE = process.env.AI_TESTERS_APP_URL || 'http://localhost:3000';
const dayNumber = () => {
  const file = path.join(STATE, 'day.txt');
  return process.env.AI_TESTERS_DAY || (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : '1');
};
const personas = JSON.parse(fs.readFileSync(path.join(HERE, 'personas.json'), 'utf8'));

const DEVICES = {
  'budget-phone': { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 11; Infinix X6511) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36' },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36' },
  laptop: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 },
};
// Roughly a weak 3G connection, for testers on slow data.
const SLOW = { offline: false, latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (200 * 1024) / 8 };

async function serve() {
  // The machine's pre-installed Playwright resolves through require(), not ESM import.
  const { chromium } = createRequire(import.meta.url)('playwright');
  // We close the browser ourselves on stop, after each tester's video is written.
  const browser = await chromium.launch({ handleSIGTERM: false, handleSIGINT: false, handleSIGHUP: false });
  const tabs = new Map(); // tester id -> { context, page, events }
  // Closing each context first is what writes its video to disk.
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, async () => {
      await Promise.all([...tabs.values()].map((t) => t.context.close().catch(() => {})));
      await browser.close().catch(() => {});
      process.exit(0);
    });
  }

  async function tab(id) {
    if (tabs.has(id)) return tabs.get(id);
    const persona = personas.find((p) => p.id === id);
    if (!persona) throw new Error(`Unknown tester "${id}". Known: ${personas.map((p) => p.id).join(', ')}`);
    const sessionFile = path.join(STATE, 'sessions', `${id}.json`);
    const device = DEVICES[persona.device];
    const videoDir = path.join(STATE, 'video', `day-${dayNumber()}`, 'raw', id);
    fs.mkdirSync(videoDir, { recursive: true });
    const startedAt = new Date().toISOString();
    const context = await browser.newContext({
      ...device,
      recordVideo: { dir: videoDir, size: device.viewport.width > 1000 ? { width: 1280, height: 720 } : device.viewport },
      locale: 'en-NG',
      timezoneId: 'Africa/Lagos',
      storageState: fs.existsSync(sessionFile) ? sessionFile : undefined,
    });
    // The site owner's Vercel firewall rule can let the testers past the bot
    // checkpoint by a secret header. It goes to the site's own address only.
    const bypass = process.env.AI_TESTERS_BYPASS_HEADER; // "name: value"
    if (bypass?.includes(':')) {
      const [name, ...rest] = bypass.split(':');
      const origin = new URL(BASE).origin;
      await context.route((url) => url.origin === origin, (route) =>
        route.continue({ headers: { ...route.request().headers(), [name.trim().toLowerCase()]: rest.join(':').trim() } }));
    }
    const page = await context.newPage();
    // Remember when this recording started, to line the video up with the timeline.
    page.video()?.path().then((file) => {
      fs.writeFileSync(`${file}.json`, JSON.stringify({ tester: id, startedAt }));
    }).catch(() => {});
    const events = [];
    page.on('pageerror', (e) => events.push(`page crashed: ${e.message.slice(0, 200)}`));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/openstreetmap|tile\.|Failed to load resource|stripe/i.test(m.text())) {
        events.push(`console error: ${m.text().slice(0, 200)}`);
      }
    });
    page.on('dialog', async (d) => { events.push(`browser dialog: "${d.message()}" (accepted)`); await d.accept(); });
    if (persona.slowNetwork) {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.emulateNetworkConditions', SLOW);
    }
    const t = { context, page, events, sessionFile, seq: 0, lastThought: null };
    tabs.set(id, t);
    return t;
  }

  async function settle(page) {
    await page.waitForLoadState('domcontentloaded', { timeout: 15000 }).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(400);
  }

  async function describe(t) {
    const { page } = t;
    const info = await page.evaluate(() => {
      const visible = (el) => {
        if (el.closest('[aria-hidden="true"], [inert]')) return false;
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
      };
      const clean = (s) => (s || '').replace(/\s+/g, ' ').trim().slice(0, 90);
      const nameOf = (el) => {
        const labelled = el.getAttribute('aria-labelledby');
        const byId = labelled && labelled.split(' ').map((i) => document.getElementById(i)?.innerText).join(' ');
        const label = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.innerText;
        return clean(el.getAttribute('aria-label') || byId || label || el.closest('label')?.innerText || el.innerText
          || el.getAttribute('placeholder') || el.getAttribute('title') || el.querySelector('img')?.alt || el.getAttribute('name'));
      };
      document.querySelectorAll('[data-ai-id]').forEach((el) => el.removeAttribute('data-ai-id'));
      const selector = 'label[for], a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=link], [role=tab], [role=checkbox], [role=radio], [role=switch], [role=combobox], [role=option], [role=menuitem], [role=menuitemcheckbox], [contenteditable=true], summary';
      const items = [];
      let n = 0;
      for (const el of document.querySelectorAll(selector)) {
        const isFile = el.tagName === 'INPUT' && el.type === 'file';
        if (!isFile && !visible(el)) continue;
        // Visually hidden controls (e.g. a radio styled as a card) are used through their visible label instead.
        const box = el.getBoundingClientRect();
        if (!isFile && el.tagName !== 'LABEL' && box.width < 4 && box.height < 4) continue;
        // A label only matters when it is how you reach a hidden control.
        if (el.tagName === 'LABEL') {
          const target = document.getElementById(el.htmlFor);
          const tb = target?.getBoundingClientRect();
          if (!target || (tb && tb.width >= 4 && tb.height >= 4)) continue;
        }
        n += 1;
        el.setAttribute('data-ai-id', String(n));
        const tag = el.tagName.toLowerCase();
        const hidden = tag === 'label' ? document.getElementById(el.htmlFor) : null;
        const role = hidden ? `choice (${hidden.getAttribute('role') || hidden.type || 'option'})` : el.getAttribute('role') || (tag === 'a' ? 'link' : tag === 'input' ? `${el.type || 'text'} field` : tag === 'textarea' ? 'text area' : tag === 'select' ? 'dropdown' : tag);
        let line = `[${n}] ${role} "${nameOf(el)}"`;
        if ('value' in el && el.value && !isFile && el.type !== 'password' && el.type !== 'checkbox' && el.type !== 'radio') line += ` value="${clean(el.value)}"`;
        if (hidden) line += (hidden.checked || hidden.getAttribute('aria-checked') === 'true' || hidden.getAttribute('data-state') === 'checked') ? ' (selected)' : ' (not selected)';
        if (el.type === 'checkbox' || el.type === 'radio' || ['checkbox', 'radio', 'switch'].includes(el.getAttribute('role') || '')) {
          line += (el.checked || el.getAttribute('aria-checked') === 'true' || el.getAttribute('data-state') === 'checked') ? ' (on)' : ' (off)';
        }
        if (tag === 'select') line += ` options: ${[...el.options].map((o) => clean(o.text)).slice(0, 15).join(' | ')}`;
        if (el.disabled || el.getAttribute('aria-disabled') === 'true') line += ' (disabled)';
        if (el.getAttribute('aria-invalid') === 'true') line += ' (marked invalid)';
        if (tag === 'a') line += ` -> ${el.getAttribute('href')}`;
        items.push(line);
        if (items.length >= 120) break;
      }
      // Page text as a screen reader gets it: decorative copies (aria-hidden, e.g.
      // letter-by-letter animations) are skipped and their label read instead.
      const readable = (node) => {
        if (node.nodeType === Node.TEXT_NODE) return node.textContent;
        if (node.nodeType !== Node.ELEMENT_NODE) return '';
        const el = node;
        if (el.getAttribute('aria-hidden') === 'true' || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG'].includes(el.tagName.toUpperCase())) return '';
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return '';
        const label = el.getAttribute('aria-label');
        const inner = [...el.childNodes].map(readable).join('');
        const out = label && !inner.trim() ? label : inner;
        const block = /^(block|flex|grid|list-item|table|table-row|flow-root)$/.test(style.display) || el.tagName === 'BR';
        return block ? `\n${out}\n` : out;
      };
      const dialog = [...document.querySelectorAll('[role=dialog], [role=alertdialog]')].find(visible);
      const root = dialog || document.querySelector('main') || document.body;
      const toasts = [...document.querySelectorAll('[role=status], [role=alert], [data-sonner-toast], li[data-state=open]')]
        .filter(visible).map((el) => clean(el.innerText)).filter(Boolean);
      return {
        url: location.pathname + location.search,
        title: document.title,
        dialog: dialog ? clean(dialog.querySelector('h2, [id$=title]')?.innerText || 'a dialog is open') : null,
        text: readable(root).replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 3500),
        scrolled: `${Math.round(scrollY)} of ${Math.max(0, document.documentElement.scrollHeight - innerHeight)}px`,
        toasts: [...new Set(toasts)].slice(0, 5),
        items,
      };
    });
    const events = t.events.splice(0);
    // IndexedDB holds the Firebase login, so include it or testers are signed out every day.
    await t.context.storageState({ path: t.sessionFile, indexedDB: true }).catch(() => {});
    return [
      `PAGE: ${info.title} (${info.url}), scrolled ${info.scrolled}`,
      info.dialog ? `DIALOG OPEN: ${info.dialog}` : null,
      info.toasts.length ? `MESSAGES ON SCREEN: ${info.toasts.join(' / ')}` : null,
      events.length ? `PROBLEMS NOTICED: ${events.join(' / ')}` : null,
      `\nTEXT ON SCREEN${info.dialog ? ' (inside the dialog)' : ''}:\n${info.text}`,
      `\nTHINGS YOU CAN USE:\n${info.items.join('\n')}`,
    ].filter(Boolean).join('\n');
  }

  /** Saves a screenshot and a line in the tester's timeline for today. */
  async function record(id, t, cmd, args, label = null) {
    const dir = path.join(STATE, 'timeline', `day-${dayNumber()}`, id);
    fs.mkdirSync(dir, { recursive: true });
    t.seq += 1;
    const file = path.join(dir, `${String(Date.now())}-${String(t.seq).padStart(3, '0')}.jpg`);
    await t.page.screenshot({ path: file, type: 'jpeg', quality: 60, scale: 'css' }).catch(() => {});
    const entry = {
      time: new Date().toISOString(), cmd, args, url: new URL(t.page.url()).pathname,
      shot: path.relative(path.join(STATE, 'timeline'), file), thought: t.lastThought, label,
    };
    t.lastThought = null;
    fs.appendFileSync(path.join(STATE, 'timeline', `day-${dayNumber()}`, `${id}.jsonl`), `${JSON.stringify(entry)}\n`);
  }

  async function run(id, cmd, args) {
    const t = await tab(id);
    const { page } = t;
    if (cmd === 'think') {
      t.lastThought = args.join(' ').slice(0, 600);
      return 'Noted.';
    }
    const el = (n) => {
      const loc = page.locator(`[data-ai-id="${Number(n)}"]`);
      return loc;
    };
    // What the tester tapped or typed into, in words, for the video captions.
    const label = ['click', 'type', 'select', 'upload'].includes(cmd)
      ? await el(args[0]).evaluate((n) => {
        const own = n.getAttribute('aria-label') || n.innerText || n.getAttribute('placeholder') || n.getAttribute('name') || '';
        const byFor = n.id ? document.querySelector(`label[for="${CSS.escape(n.id)}"]`)?.innerText : '';
        return (byFor || own).replace(/\s+/g, ' ').trim().slice(0, 60);
      }, undefined, { timeout: 2000 }).catch(() => null)
      : null;
    switch (cmd) {
      case 'open': await page.goto(new URL(args[0] || '/', BASE).toString(), { timeout: 30000 }); break;
      case 'look': break;
      case 'click': {
        const target = el(args[0]);
        try {
          await target.click({ timeout: 5000 });
        } catch (error) {
          // Something visible sits on top (e.g. a card over a hidden radio): tap it the way a finger would land on it.
          if (!/intercepts pointer events|not visible|outside of the viewport/i.test(String(error))) throw error;
          await target.dispatchEvent('click');
        }
        break;
      }
      case 'type': {
        const target = el(args[0]);
        const secret = await target.evaluate((n) => n.type === 'password').catch(() => false);
        await target.fill(args.slice(1).join(' '), { timeout: 8000 });
        if (secret) args = [args[0], '••••••'];
        break;
      }
      case 'select': {
        const target = el(args[0]);
        const label = args.slice(1).join(' ');
        if (await target.evaluate((n) => n.tagName === 'SELECT')) await target.selectOption({ label });
        else { await target.click(); await page.getByRole('option', { name: label, exact: false }).first().click({ timeout: 8000 }); }
        break;
      }
      case 'upload': await el(args[0]).setInputFiles(args.slice(1).map((f) => galleryFile(id, f))); break;
      case 'press': await page.keyboard.press(args[0] || 'Enter'); break;
      case 'scroll': await page.mouse.wheel(0, args[0] === 'up' ? -600 : 600); break;
      case 'back': await page.goBack({ timeout: 15000 }); break;
      case 'wait': await page.waitForTimeout(Math.min(Number(args[0]) || 1000, 10000)); break;
      case 'shot': {
        const dir = path.join(STATE, 'shots');
        fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, `${id}-${new Date().toISOString().replace(/[:.]/g, '-')}.png`);
        await page.screenshot({ path: file });
        return `Screenshot saved: ${file}\n(Open it with your Read tool to see the screen.)`;
      }
      default: throw new Error(`Unknown command "${cmd}".`);
    }
    await settle(page);
    const description = await describe(t);
    await record(id, t, cmd, args, label);
    return description;
  }

  http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', async () => {
      try {
        const { id, cmd, args } = JSON.parse(body);
        res.end(await run(id, cmd, args));
      } catch (error) {
        res.statusCode = 400;
        res.end(`That didn't work: ${String(error?.message || error).split('\n')[0].slice(0, 300)}\nTry "look" to see the screen again.`);
      }
    });
  }).listen(PORT, '127.0.0.1', () => console.log(`AI tester browser driver on :${PORT}, site ${BASE}`));
}

if (process.argv[2] === 'serve') {
  await serve();
} else {
  const [id, cmd, ...args] = process.argv.slice(2);
  if (!id || !cmd) {
    console.log('Usage: node testing/ai-testers/browser.mjs <tester> <command> [args]');
    process.exit(1);
  }
  const res = await fetch(`http://127.0.0.1:${PORT}`, { method: 'POST', body: JSON.stringify({ id, cmd, args }) })
    .catch(() => null);
  if (!res) {
    console.log('The browser driver is not running. Start it with: node testing/ai-testers/browser.mjs serve');
    process.exit(1);
  }
  console.log(await res.text());
}
