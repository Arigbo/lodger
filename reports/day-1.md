# Day 1 (rerun): discover, sign up, list, browse

Visual timeline: https://claude.ai/artifact/LRyiL1tywmiZLhtz1pyCpm
Videos (one per tester, by flow): https://claude.ai/artifact/DkLB4c4pH2oqYc9ez1pSf1

A fresh start after the fixes from the first run (run-1 reports are in
`reports/run-1/`). The database was wiped, the demo data reseeded, and the
eight new testers signed up from scratch with new passwords.

## What happened

All nine testers finished. Every student signed up and browsed; every
landlord who needed an account made one.

- **Landlords:**
  - Chinedu and Emeka published a listing each near UNIPORT.
  - Folake published Room 1 and saved Room 2 as a draft.
  - Grace (the demo landlord) got her Yaba flat to a 5/5 listing and answered applicants.
- **Students:**
  - Chiamaka chatted with Grace (who replied in about a minute) and sent a request.
  - Tunde messaged Grace with five questions.
  - Ibrahim saved both Choba listings and messaged Chinedu.
  - Ngozi tried to request with a friend but couldn't send it (bug below, now fixed).
  - Blessing found nothing near UNIPORT, because she searched before the Choba listings went up.

**Moods:** 2, 3, 3, 3, 3, 3, 4, 4 and 4 (average 3.2). Run 1 scored 2 to 3.

**Issues:** 81 in total: 1 blocker, 19 major, 35 minor and 26 polish. Run 1 had 93: 3 blockers, 31 major.

## Fixed since run 1 (none of these came back)

- Publishing failed without a map pin. It now asks for one, and Mapbox address search works. 0 testers stuck.
- Money showed in dollars. Everything now shows naira.
- The listing wizard lost work or showed "0 Assets". Drafts now autosave, and the review step counts photos.
- The lease said "Nill" everywhere. Placeholders are filled in, and there are signature lines.
- People had to sign in again after signing up. That's gone; sign-up lands on the dashboard.
- The help button covered "Sign in to request". It no longer reports covering that bar (see below for other spots).
- Prices were cut off, the photo viewer broke at 360px, and there was no way to report a listing.

## Bugs found today, fixed before day 2

1. **New listings and edits were slow to reach public pages.**
   - Ibrahim: the "Choba" search found 0 homes about 35 seconds after a Choba listing went up.
   - Ngozi: signed out, she saw 1 photo; signed in, she saw 5.
   - Cause: the cache was cleared, but the pre-built pages weren't.
   - Fix: the refresh now also drops those pages, and it also runs on delete and when a home is let.
2. **The dashboard stayed on grey boxes after sign-up until a reload** (Chiamaka, and probably Ngozi).
   - Cause: the profile listener could start before the new sign-in reached the database. It was refused and never retried.
   - Fix: it now retries.
3. **The request with a friend failed silently with a one-word name** (Ngozi).
   - Cause: the error was a toast hidden behind the dialog.
   - Fix: it's now shown under the field, with clearer joint-tenancy wording.
4. **Address suggestions reopened over the map after picking one** (Chinedu, Emeka and Folake).
   - Cause: picking filled the box, and that ran a new search.
   - Fix: picking no longer searches, and Escape or clicking away closes the list.
5. **The fee wording hinted at extra fees** (Tunde): "before any fees" and "agency, legal or service fees".
   - Fix: it now says Lodger charges students nothing on top, and to ask the landlord what the rent covers.
6. **Demo listings didn't tick power or water amenities**, so those filters found 0 (Tunde and Chiamaka).
   - Fixed in the demo seed. This only applies to fresh seeds; Grace's existing listings keep what she set.

## Not real bugs

- **Blessing's "no homes near UNIPORT"** (blocker): she searched at 11:54 and 11:55, and the Choba listings were published at 11:55 and 11:56.
- **The empty olive box in the home page headline** (5 testers): a screenshot taken mid-animation. It keeps recurring, though, so it's worth making the rotating word fade instead.

## Top open issues

1. **There's no way to copy a listing or list several rooms in one building, and no hostel type** (Chinedu, Emeka and Folake, all landlords).
2. **Student profiles give landlords nothing to screen on**: no course, level, phone or "about me" (Grace). Students also asked for an about-me field (Chiamaka, Ngozi and Ibrahim).
3. **Listings don't say whether rent is per room or for the whole home** (Chiamaka, Tunde and Ngozi).
4. **Sign-up doesn't preset Nigeria, and the school list ignores the state** (5 testers). The sign-up choices aren't used later either: currency and the default filters (Ngozi).
5. **"Email already in use" only shows after all four sign-up steps** (Grace).
6. **Nothing explains whether landlords are checked**, and there's no "notify me" when a search is empty (Blessing and Ibrahim).
7. **Notifications says "You're all caught up" above unread items** (Blessing and Grace).
8. **Saving settings shows no confirmation** (4 testers).
9. **The "Draft for me" description reads badly** ("and 1 more") (Chinedu and Folake). The listing quality card doesn't say what to improve (Folake).
10. **Drafts don't show on the Properties page** (Folake).
11. **Payout timing and Stripe for Nigerian banks are unexplained** (Emeka). The fee is shown only as a percentage (Emeka and Chinedu).
12. **Confusing words**: "Proxied", "Location Hub", "BHK" and "WhatsApp URL" (Chinedu and Folake). New accounts see "Welcome back" (Chinedu and Folake).
13. **The privacy policy doesn't list Mapbox**, and it and Settings disagree on who sees a student's phone number (Ibrahim).
14. **The help button still covers the show-password eye on sign-up** (Chiamaka and Ngozi).
15. **Choosing several photos at once fails silently**, and you can't choose the cover photo (Emeka).

## Waiting for tomorrow

- Grace: answer Chiamaka's request (a viewing on Friday after 2pm) and Tunde's questions.
- Chinedu: answer Ibrahim's four questions.
- Ngozi: get Adaeze's full name and phone, then send the request.
- Folake: finish Room 2.
