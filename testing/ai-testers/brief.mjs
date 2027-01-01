/** Prints a tester's filled-in brief for a day: node testing/ai-testers/brief.mjs <tester> [day] */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STATE = path.resolve(process.env.AI_TESTERS_STATE || path.join(HERE, 'state'));
const [id, dayArg] = process.argv.slice(2);
const day = Number(dayArg || fs.readFileSync(path.join(STATE, 'day.txt'), 'utf8').trim());
const persona = JSON.parse(fs.readFileSync(path.join(HERE, 'personas.json'), 'utf8')).find((p) => p.id === id);
if (!persona) throw new Error(`Unknown tester ${id}`);

const DEVICE = {
  'budget-phone': 'a cheap Android phone with a small screen (360 px wide)',
  phone: 'an Android phone (390 px wide)',
  laptop: 'a laptop (1366 x 768)',
};
const FOCUS = {
  student: [
    'Discover Lodger as if you just heard about it from a friend. Look around, then sign up and set up your profile, and start browsing for rooms.',
    'Search properly: use search, filters and sorting, shortlist homes you like, and look closely at a few listings.',
    'Contact a landlord about a home you like, or send a rental request.',
    'Follow up on your requests, check messages and notifications, negotiate if needed.',
    'If a landlord has accepted you, read and sign the lease, and try paying. If not, keep chasing or try another home.',
    'Settle in: look at your tenancy, payment history and notifications. If you have no home yet, keep trying.',
    'Something has gone wrong in your room (or with your search): report a repair or ask for help.',
    'Edge cases: change your mind about something, edit your profile, try things a normal person might try.',
    "Explore anything you haven't used yet: reviews, help pages, settings.",
    'Final visit. Check on everything, then reflect honestly: would you use Lodger for real and recommend it? Why or why not?',
  ],
  landlord: [
    'Discover Lodger as if you just heard about it. Look around, sign up, and list your property (or properties) with photos. (If you already have an account and listings, sign in, check your listings and answer anything waiting for you.)',
    'Check how your listing looks to students, improve it, and look for any requests or messages.',
    'Respond to rental requests and messages from students.',
    'Accept or decline requests and send leases to the students you want.',
    'Follow up on leases you sent and any payments.',
    'Look at your tenants and payment records as if preparing a report for yourself (or the owner).',
    'Handle any repair requests and messages.',
    'Edit or pause a listing, and try edge cases a normal landlord might hit.',
    "Explore anything you haven't used yet: account, payout and notification settings, help pages.",
    'Final visit. Check on everything, then reflect honestly: would you use Lodger for real and recommend it? Why or why not?',
  ],
};
// Test-copy logins live with the test data (state/credentials.json, saved on the
// claude/ai-testers-state branch), not in the code. A new tester gets a random one.
const credsFile = path.join(STATE, 'credentials.json');
const creds = fs.existsSync(credsFile) ? JSON.parse(fs.readFileSync(credsFile, 'utf8')) : {};
if (!creds[id]) {
  creds[id] = `${crypto.randomBytes(9).toString('base64url')}#7`;
  fs.mkdirSync(STATE, { recursive: true });
  fs.writeFileSync(credsFile, `${JSON.stringify(creds, null, 2)}\n`);
}

const journalFile = path.join(STATE, 'personas', id, 'journal.md');
const journal = fs.existsSync(journalFile) ? fs.readFileSync(journalFile, 'utf8').trim() : 'This is your first day. You have never used Lodger before.';
// Landlords with their own photos (assets/<id>/) see only those, so no two
// landlords upload the same picture; everyone else sees the shared gallery.
const ownGallery = path.join(HERE, 'assets', id);
const galleryDir = fs.existsSync(ownGallery) ? ownGallery : path.join(HERE, 'assets');
const gallery = fs.readdirSync(galleryDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort().join(', ');
const values = {
  ...persona, gallery, password: creds[id], day, state: STATE, device: DEVICE[persona.device] + (persona.slowNetwork ? ', on slow mobile data' : ''),
  role: persona.role === 'student' ? 'student' : 'landlord', focus: FOCUS[persona.role][day - 1], journal,
};
const brief = fs.readFileSync(path.join(HERE, 'tester-brief.md'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => String(values[k] ?? ''));
process.stdout.write(brief);
