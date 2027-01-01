# AI tester group: daily runbook

Nine AI personas (5 students, 4 landlords, see `personas.json`) use a private
copy of Lodger once a day for 10 days and report what they experience. The copy
runs on the Firebase emulators; data carries over from day to day. Nothing
touches the live site or its database.

## Each day

Run from the repository root, on the latest code branch.

1. `npm ci` if `node_modules` is missing (a fresh container).
2. `testing/ai-testers/restore-state.sh` restores yesterday's state from the
   `claude/ai-testers-state` branch. Today is the saved day + 1: write it to
   `testing/ai-testers/state/day.txt`.
3. `testing/ai-testers/up.sh` starts the emulators with the saved data, builds
   and starts the app on :3000, and starts the browser driver on :4555.
4. Run every persona in `personas.json` as its own background agent, all at
   once, each told to run `node testing/ai-testers/brief.mjs <id> <day>` and
   follow that brief. Landlords and students interact through the site.
5. While they run, `node testing/ai-testers/live.mjs` makes a snapshot of every
   tester's current screen.
6. When all have finished: `node testing/ai-testers/timeline.mjs <day>` builds
   the visual timeline page (`state/timeline/day-N/index.html`); publish it and
   add its link to `state/links.json`.
7. Write `state/reports/day-N.md` from the testers' `day-N.json` files: what
   happened, issues ranked by severity and how many testers hit each, what was
   fixed, what is pending for tomorrow.
8. `testing/ai-testers/down.sh driver` stops the browser driver, which writes
   each tester's browser recording. Then `node testing/ai-testers/video.mjs <day>`
   turns them into videos with idle time cut, captions of what they tapped,
   chapters by flow and their thoughts beside it (`state/video/day-N/`).
   Publish `index.html` with every `*.mp4` and `*.vtt` in that folder as one
   page (a file is at most 32 MB, a batch 64 MB: send the rest in later
   batches) and add its link to `state/links.json` under `videos`.
9. `testing/ai-testers/save-state.sh` (exports today's database and saves
   everything; it refuses to save if the export fails), then
   `testing/ai-testers/down.sh`.

On day 10, also write `state/reports/final.md`: the top problems across all ten
days with evidence, each persona's story, what worked, and recommended fixes in
order.

## Focus by day

| Day | Students | Landlords |
|---|---|---|
| 1 | Discover Lodger, sign up, set up your profile, browse | Discover Lodger, sign up, list your property (or properties) with photos |
| 2 | Search properly, shortlist, look closely at a few listings | Check your listing as students see it, improve it, look for requests |
| 3 | Contact a landlord or send a rental request | Respond to requests and messages |
| 4 | Follow up on requests, message landlords, negotiate | Accept or decline requests, send leases |
| 5 | Read and sign a lease if offered; try paying | Follow leases and payments |
| 6 | Settle in: tenancy page, payments history, notifications | Tenants and payments records |
| 7 | Something goes wrong: report a repair, ask questions | Handle repairs and messages |
| 8 | Edge cases: change your mind, edit profile, other device habits | Edit or pause a listing, edge cases |
| 9 | Explore what you haven't used; reviews; help pages | Explore what you haven't used; account and payout settings |
| 10 | Final visit, then reflect: would you use and recommend Lodger? | Final visit, then reflect: would you use and recommend Lodger? |

## State

`testing/ai-testers/state/` (git-ignored) holds the emulator export, the
testers' test-copy logins (`credentials.json`, made by `brief.mjs`; they only
work on the emulators), browser sessions, journals, daily feedback, screenshots, videos and reports. Between days
`save-state.sh` keeps all of it except the screenshots and videos (each day's
timeline and video pages hold those) on the `claude/ai-testers-state` branch, and
`restore-state.sh` brings it back. That branch is data, never merged.

## Live site (real accounts)

Since 30 Dec 2026 the testers use the live site with real accounts on the real
Firebase project (all emails end in `@testers.lodger`):

- Start only the browser driver: `testing/ai-testers/live-up.sh` (no emulators,
  no local build). Stop it with `testing/ai-testers/down.sh driver`.
- **Landlords go first.** Students can only browse, save and request homes that
  are already published, and a landlord takes 15 to 20 minutes to publish one.
  Start the four landlords, then start the students only once the `properties`
  collection has at least two listings (a read-only count every few minutes).
  On later days, start students once every landlord who is listing that day has
  published. If a student finishes having seen no homes anyway, resume them to
  browse once homes are live.
- Vercel's security checkpoint blocks several automated browsers from one
  address ("Failed to verify your browser, Code 21"). The site owner adds a
  firewall rule in Vercel that bypasses a secret header, and the header goes in
  `state/bypass-header` as `name: value` (never committed or saved).
- Publishing a listing needs a verified email, and `@testers.lodger` has no
  inbox. Once testers have signed up, run
  `node testing/ai-testers/verify-tester-emails.mjs` (it only touches
  `@testers.lodger` accounts), as if each tester tapped the emailed link.
- Remove everything the testers made: `node scripts/remove-tester-data.mjs`
  (dry run) then `--yes`.
- Save the day with `testing/ai-testers/save-state.sh --live`. It saves diaries,
  feedback, reports and timeline logs, but never the passwords or browser logins:
  this repository is public and those accounts are real.
