# Live day 1: discover, sign up, list, browse

Visual timeline: https://claude.ai/artifact/5smQrvP52D4QU6HKdG6iWE
Videos (one per tester, by flow): https://claude.ai/artifact/N8NGb9uA622W4zcunMzaaG

The first day on the **real live site** (https://lodger-ancient.vercel.app) with
**real accounts** on the real Firebase project (all emails end in
`@testers.lodger`). No emulators and no seeded demo data: Grace is a new
landlord here, not the demo landlord. The emulator runs are in
`reports/run-1/` and `reports/run-2-emulator/`.

The timeline page embeds about 830 screenshots, so people outside the
organisation probably can't open it. People inside can.

## What happened

All nine testers finished. Chiamaka was resumed once to finish sign-up and
did (see her "Day 1 (later)" note). No tester stalled. Everyone made an
account, but **no listing went live**, so every student saw an empty site.

- **Landlords:** all four filled in all seven steps of Add property, and all four were stopped at "Publish listing".
  - Grace (Akoka self-contain, ₦650,000 a year): Publish did nothing. After a crash and signing in again, her draft had lost its photos and description.
  - Folake (Akoka self-contain, ₦50,000): "Could not publish" three times, then "Could not save draft".
  - Chinedu (Room 3 of 8, Choba): "Could not publish", then Save draft failed. After that his dashboard, Properties page and sign-in all stopped working.
  - Emeka (Emeka Lodge, Alakahia): "Could not publish" twice, then his dashboard wouldn't load.
- **Students:** all five signed up. Four set up a profile; Blessing's settings page never loaded.
  - Chiamaka (UNILAG, under ₦45k): 0 homes, including after waiting about 5 minutes. The site then showed the Vercel "Failed to verify your browser" page.
  - Tunde (UNILAG/Yaba): 0 homes. Read the FAQ and fees, and liked how honest they were.
  - Blessing (UNIPORT): 0 homes. After sign-up her dashboard kept crashing or loading forever.
  - Ibrahim (UNIPORT/Choba): 0 homes. Read the privacy policy and terms closely and found gaps (below).
  - Ngozi (2-bedroom near UNILAG, with a friend): 0 homes, and found nothing about sharing a flat.

**Moods:** 2, 2, 2, 2, 2, 2, 2, 2 and 3 (average 2.1). Only Tunde gave a 3. The emulator rerun averaged 3.2.

**Issues:** 82 reported in total.
- 69 look like real problems: 8 blocker, 12 major, 25 minor and 24 polish. The 8 blockers come down to 2 problems, listed below.
- 13 were likely caused by Vercel's bot check, not by Lodger (4 blocker, 6 major, 3 minor). They're listed separately at the end and left out of the lists below.

## What's on the live site now

From a read-only Firestore query with the admin SDK (about 14 document reads in all):

| What | Count |
|---|---|
| Tester accounts | 9 (all `@testers.lodger`) |
| Properties (published listings) | **0** |
| Property drafts | 4, one per landlord, each saved at step 5 of 7 |
| Rental applications | 0 |
| Messages | 0 |
| Lease agreements | 0 |

The drafts:
- Grace: "Self-contain near UNILAG main gate, Akoka"
- Folake: "Self contain near UNILAG gate, Akoka"
- Chinedu: "Self-contain room near UNIPORT, Choba (Room 3)"
- Emeka: "New Self-Contain Rooms at Emeka Lodge, Alakahia (5 mins to UNIPORT)"

## Issues (deduplicated)

### Blocker

1. **Publishing fails because photo uploads aren't configured on the live site (missing Cloudinary settings).** All four landlords hit it: Grace, Folake, Chinedu and Emeka.
   - The console said `Publish failed: Error: Media uploads are not configured.`
   - This is a setup gap in the Vercel environment, not a code bug. The Cloudinary environment variables need to be set on Vercel before day 2.
   - The message landlords see gives no reason ("Could not publish. Your work is still here…"). For Grace, nothing happened at all.
2. **Students saw an empty site because of blocker 1.** Chiamaka, Tunde, Ibrahim and Ngozi rated it a blocker, and Blessing rated it major.
   - Every search and "Browse all homes" showed 0 homes, signed in or out.
   - The homepage still says "Available now: Rooms near campus you can request today" above an empty box. Four students called that misleading. It needs an honest empty state.

### Major

1. **Save draft fails after a failed publish** (Folake, Chinedu and Emeka). It says "Could not save draft. Check your connection" when the connection is fine. The console showed `Request failed (403)`, which may also be the bot check.
2. **The draft lost its photos and description after a crash and re-login** (Grace). Save draft also gave no feedback; the header kept saying "Draft saved 6 minutes ago". All four drafts in the database are stuck at step 5.
3. **There's no way to list several rooms in one block, and no Hostel type** (Chinedu and Emeka). Chinedu has 8 rooms, Emeka 6.
4. **Photo slots are fixed, with one photo each, and choosing several photos at once silently adds none** (Emeka, Chinedu and Grace). The slots, such as Living Room, don't fit a self-contain.
5. **Address search problems** (Chinedu, Emeka, Grace and Folake).
   - It can't find Choba near UNIPORT or Alakahia, and the pin dropped about 10 km from campus (Chinedu).
   - After picking a suggestion, it still says "No match".
6. **The rent filter doesn't say per month or per year** (Tunde, Chiamaka, Ibrahim and Ngozi). Lagos and Choba landlords often quote yearly rent.
7. **When signed in, public pages have no Dashboard or account link** (Ibrahim and Tunde).
8. **Settings and the privacy policy disagree on who sees a student's phone number** (Ibrahim).
9. **The lease has no field for a caretaker or managing agent separate from the owner** (Chinedu).
10. **Nothing explains how to share a flat or split a lease with a friend** (Ngozi). The joint-tenancy option is only in the request dialog, which she never reached.

### Minor

1. **Student profiles have no "about me" or bio field** (Chiamaka, Tunde and Ibrahim). The privacy policy mentions a bio.
2. **The 20% fee is shown only as a percentage, not as the naira a landlord receives** (Grace, Folake and Emeka). The landlord page promises the amount is shown when you set your price. Emeka also asked when Stripe payouts arrive.
3. **The review step shows blank grey photo thumbnails and leaves out the description and caution fee** (Folake, Chinedu and Emeka).
4. **The lease template still shows `{{LANDLORD_NAME}}` and similar placeholders**, and "Generate from Property Data" didn't fill them in (Folake and Chinedu).
5. **The results page empties the search box and the sort**, and searching again from there didn't seem to run (Tunde, Blessing and Chiamaka).
6. **Students can't save a search or get alerted when a matching home is listed** (Ibrahim). An empty search only says "Check back soon".
7. **Sign-up requires a phone number, with an American example "(123) 456-7890" and no reason given** (Chiamaka).
8. **The School filter doesn't use the school in the student's profile** (Chiamaka).
9. **Nothing says how landlords are checked or verified** (Blessing).
10. **Nothing says what happens on withdrawing a request, if a landlord never replies, or with deposits and refunds** (Ibrahim).

### Polish

1. **Sign-up doesn't put Nigeria first, the school list ignores the chosen state, and currency isn't preset to NGN** (7 testers: Grace, Folake, Chinedu, Chiamaka, Tunde, Ibrahim and Ngozi).
2. **Wording from the wrong market or that's confusing** (Grace, Folake, Chinedu, Emeka, Ibrahim and Ngozi).
   - Property types and amenities: "BHK", "Mansion", "Penthouse", "Dishwasher", "Gym Access".
   - Labels: "Location Hub", "Proxied: University of …", "WhatsApp URL", "ZIP code".
   - The awkward auto-drafted description.
3. **The homepage headline shows an empty olive box** where the rotating word should be (Chinedu, Emeka, Tunde and Blessing).
4. **New accounts see "Welcome back"** (Folake, Chinedu and Emeka).
5. **Things overlap** (Chiamaka, Tunde, Ibrahim and Blessing):
   - The cookie notice covers the "Search homes" button.
   - The help button covers the show-password eye and the Terms link.
6. **The Stripe payouts banner comes back after being dismissed** (Folake).
7. **The dashboard's 1-5 step circles have no labels** (Blessing).
8. **The Leases page subtitle contradicts its empty state** (Tunde).
9. **Settings has no data export or email preferences** (Ibrahim).

## Likely caused by the Vercel bot check, not Lodger bugs

Vercel's bot check still challenged some testers' requests even with the
bypass header (about 27 of 144 requests measured). When it blocks a script
file, the page breaks. These 13 reports are counted apart from the totals
above. Seven testers were affected: Grace, Folake, Chinedu, Emeka, Chiamaka,
Blessing and Ngozi. Tunde wasn't, and Ibrahim only possibly: half of his
homepage headline was missing.

- **"Something went wrong" pages, with a ChunkLoadError in the console:**
  - Grace: on the home page's first load, after step 1 of Add property, and on Notifications.
  - Folake: after step 1 of Add property.
  - Also Chinedu (Properties), Emeka (dashboard) and Blessing (dashboard).
- **Endless "Loading your dashboard":** Grace, Folake, Chinedu, Emeka, Chiamaka, Blessing and Ngozi (Browse homes for over 12 seconds).
- **Buttons or menus that do nothing for a while after load:**
  - Chiamaka: sign-up Next, Sign in as Student, the menu and the help button.
  - Ngozi: sign-up Next.
  - Chinedu: Sign in as Landlord.
- **Plain fallback (Times-style) font or unstyled pages:** Chiamaka, Folake and Emeka.
- **"Vercel Security Checkpoint: Failed to verify your browser, Code 21":** Folake, Chiamaka and Blessing.

## Waiting for tomorrow

- **Before day 2:** set the Cloudinary upload settings on Vercel so publishing works, and check that the bot-check bypass covers every request (scripts included).
- **Landlords:** publish the four drafts. They are at step 5, so the photos and description probably have to be added again. Then:
  - Grace wants to list her other four properties.
  - Folake wants to list her other two self-contains.
  - Chinedu has 7 more rooms in the block.
- **Students:** all five are waiting for homes near their campus. Chiamaka wants UNILAG under ₦45k, Ngozi a 2-bedroom near Akoka or Bariga, and Ibrahim and Blessing want homes near UNIPORT or Choba.
- **Order:** start the landlords first on day 2, so homes are up before the students browse.
