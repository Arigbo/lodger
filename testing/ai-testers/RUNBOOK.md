# AI tester group: daily runbook

Eight AI personas (5 students, 3 landlords, see `personas.json`) use a private
copy of Lodger once a day for 10 days and report what they experience. The copy
runs on the Firebase emulators; data carries over from day to day. Nothing
touches the live site or its database.

## Each day

1. Restore the saved state into `testing/ai-testers/state/` (see "State" below)
   and write the day number to `state/day.txt`.
2. `testing/ai-testers/up.sh` starts the emulators (restoring yesterday's data),
   builds and starts the app on :3000, and starts the browser driver on :4555.
3. Run each persona as its own agent, with `tester-brief.md` filled in:
   `{{journal}}` from `state/personas/<id>/journal.md` (or "This is your first
   day."), `{{focus}}` from the plan below, `{{state}}` as the absolute state path.
   Run them in parallel; landlords and students interact through the site.
4. `node testing/ai-testers/timeline.mjs <day>` builds the visual timeline
   (`state/timeline/day-N/index.html`): every tester's screenshots in order with
   their thoughts and issues.
5. Write `state/reports/day-N.md`: what happened, the issues ranked by severity
   and how many testers hit them, quotes, and what's pending.
6. `testing/ai-testers/down.sh` saves the data and stops everything; save the state.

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

`testing/ai-testers/state/` (git-ignored) holds the emulator export, browser
sessions, journals, daily feedback, screenshots and reports. Between days it is
kept on a separate branch so the next day's run can restore it.
