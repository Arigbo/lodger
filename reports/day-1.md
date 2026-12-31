# Live day 1 (31 Dec 2026): landlords publish, students browse, save and ask

Visual timeline: https://claude.ai/artifact/R4iDHVZyFi9YLpscHnfYfv
Videos (one per tester, by flow): https://claude.ai/artifact/YQX4GHHs6CaXDhvCYY2rPy

This was the second attempt at day 1 on the live site (https://lodger-ancient.vercel.app),
with real accounts on the real Firebase project. The first attempt on 30 Dec
(`live-run-1-blocked` in `links.json`) stopped because photo uploads weren't
set up, so no landlord could publish. Today the four landlords resumed
yesterday's drafts, added photos and published. The five students started once
homes were live.

All nine testers finished. Every mood was 3/5 (average 3.0).

## What was published

Four homes, one per landlord, all self-contains, all `available`:

| Home | Landlord | Rent | Caution | Photos | Link |
|---|---|---|---|---|---|
| Self-contain near UNILAG main gate, Akoka | Grace Okafor | ₦650,000 per year | ₦100,000 | 4 | https://lodger-ancient.vercel.app/properties/sVXSMLWEzjYEd5DnAvtK |
| Self contain near UNILAG gate, Akoka | Folake Adeyemi | ₦50,000 per month | ₦50,000 | 4 | https://lodger-ancient.vercel.app/properties/QZglWKHtbySFG96yntyJ |
| Self-contain room near UNIPORT, Choba (Room 3) | Chinedu Nwosu | ₦45,000 per month | ₦45,000 | 3 | https://lodger-ancient.vercel.app/properties/PhDil0xx6Tfd0ZQpWEuh |
| New Self-Contain Rooms at Emeka Lodge, Alakahia (5 mins to UNIPORT) | Emeka Obi | ₦50,000 per month | ₦50,000 | 3 | https://lodger-ancient.vercel.app/properties/E4JMpiSuWPjTeCgSfMB2 |

Chinedu also started Room 5 (₦35,000 per month, ₦35,000 caution). It is saved
as a draft at step 2 of 7 (`propertyDrafts/uGUpimpKALvA4C9ZPCJu`).

## What each student did

| Student | School | Saved | Messaged | Requested |
|---|---|---|---|---|
| Chiamaka | UNILAG | Folake's Akoka home | Folake: can she take ₦45,000, does she have a smaller room, how much is diesel | none |
| Tunde | UNILAG | Folake's and Grace's homes | Folake and Grace: hours of light, generator and diesel, service charge, extra fees, the lease | none (he'll pick whichever landlord is clearer about money) |
| Ngozi | UNILAG | Folake's home | Folake: two rooms side by side or a 2-bedroom for her and a friend, and diesel | none (she opened the "renting with a friend" form but didn't send it) |
| Blessing | UNIPORT | Chinedu's Room 3 and Emeka Lodge | Chinedu: is it free, what does the rent cover, a viewing with her father | Emeka Lodge (pending), asking for a viewing with her father |
| Ibrahim | UNIPORT | Chinedu's Room 3 and Emeka Lodge | Chinedu: what the rent covers, the caution refund, an inspection, seeing the lease | Emeka Lodge (pending) |

Chiamaka and Ngozi also added a profile photo (now 100%). Tunde, Blessing and
Ibrahim stayed at 80% because they had no photo of themselves (see test-environment notes).

## Firestore snapshot (read-only, 13:31 UTC)

| Collection | Count | What's in it |
|---|---|---|
| properties | 4 | the four homes above |
| rentalApplications | 2 | both pending, both for Emeka Lodge (Ibrahim, Blessing) |
| messages | 8 | 6 sent directly (Folake ×3, Grace ×1, Chinedu ×2) + 2 sent with the requests to Emeka |
| notifications | 17 | 9 "Welcome to Lodger" from 30 Dec, 6 "New message", 2 "New rental request" (all 8 new ones unread) |
| propertyDrafts | 1 | Chinedu's Room 5 |
| users | 9 | 5 students, 4 landlords |
| leaseAgreements | 0 | |
| saved homes (all users) | 8 | Chiamaka 1, Tunde 2, Ibrahim 2, Blessing 2, Ngozi 1 |

Saves are stored in `users/{uid}/private/details.bookmarkedPropertyIds`, not
on `users/{uid}` itself (that field is empty for everyone). Every save a
student described is there.

**Moods:** 3, 3, 3, 3, 3, 3, 3, 3 and 3 (average 3.0).

**Issues reported:** 72 in total (2 blocker, 27 major, 23 minor, 20 polish).
Both "blockers" and many "majors" are the Vercel bot check, not the app (see below).

## Issues

Counts are how many of the nine testers hit each. App bugs are listed
separately from what the bot check and the test setup caused.

### Real app bugs

**Major**

1. **"Something went wrong" right after "Publish listing", but the listing did publish.** 4 of 4 landlords (Grace, Folake, Chinedu, Emeka).
   The whole page turns into the error screen at the moment a landlord expects success.
   Chinedu's and Emeka's tools logged `FirebaseError: Missing or insufficient permissions`.
   - **Root cause:**
     1. `DraftLoader` in `src/app/landlord/properties/new/page.tsx` keeps a live `useDoc` listener on `propertyDrafts/{id}`.
     2. Publishing deletes the draft.
     3. The rule `allow read: if resource.data.landlordId == request.auth.uid` then refuses the listener, because `resource` is null once the draft is deleted.
     4. `use-doc` emits `permission-error`, and `src/components/shared/firebase-error-listener.tsx` throws it to the global error boundary.
   - **Fix:** load the draft once with `getDoc` instead of a live listener, and/or allow read when `resource == null`.
2. **The "most you can pay" filter compares yearly rents with a monthly budget.** 2 (Tunde, Ibrahim).
   Setting 90,000 (Tunde) or 70,000 (Ibrahim) hid Grace's ₦650,000/year home, which is about ₦54,000 a month.
   The filter and its presets don't say per month or per year. Browse cards and Saved homes mix /month and /year with no monthly figure, so students do the maths themselves.
3. **Only one photo per slot, but the site then asks for 5 photos.** 2 (Emeka, Grace).
   Each slot (Kitchen, Living Room, Bedroom, Bathroom, Additional) takes one file, and picking two for Additional failed.
   The form says "Add at least 3 photos". After publishing, "Improve this listing" says "At least 5 photos" and scores 4/5.
4. **Settings says the phone number is "shared only with people you rent with", but every landlord a student requests sees it.** 1 (Ibrahim).
   The request card and the privacy policy both show that the phone goes to the landlord with the request.
5. **No way to be told when a matching home is listed.** 2 (Chiamaka: UNILAG under ₦45,000; Ngozi: 2-bedroom near UNILAG).
   Home alerts ("tell me when a home turns up") already exist on branch `claude/quirky-faraday-8toraa`, but they aren't merged or deployed.
6. **Nothing shows that a landlord is verified or checked.** 1 (Blessing). For a nervous first-timer this decides whether the site is real.

**Minor**

7. **Review step (step 7):** the photo thumbnails or cover are empty grey boxes, the description isn't shown, and there's no take-home amount after the 20% fee. 4 (all landlords).
8. **"Draft for me" reads like a template:** "Welcome to … a beautiful self contain", "ample space" for one room, "and 2 more" pasted into the prose, "Located in Yaba" when the title says Akoka. 4 (all landlords). Every one of them rewrote it.
9. **Can't choose the cover photo.** The first filled slot becomes the cover: Grace's kitchen, and a desk or room photo from "Living Room" for Emeka and Chinedu. 3 (Grace, Emeka, Chinedu).
10. **Photo slots don't fit a self-contain**, which is one room with a kitchenette and bathroom. 2 (Folake, Chinedu).
11. **No way to duplicate a listing** for similar rooms in one compound. 1 (Chinedu, who has 8 rooms and retyped everything for Room 5).
12. **No field for extra running costs.** Folake's description says "generator diesel contribution is separate" with no amount. 1 reported it (Tunde), and 3 students asked her about diesel.
13. **The FAQ doesn't say what happens if a landlord never replies,** or whether a request expires. 1 (Ibrahim).
14. **The privacy policy lists OpenStreetMap but not Mapbox,** which the listing map credits. 1 (Ibrahim).
15. **A joint tenant has to sign a printed lease;** there's no way to invite the friend to sign in the app. 1 (Ngozi).
16. **No "Saved" confirmation after saving account settings.** 1 (Blessing).

**Polish**

17. **Review-step jargon:** "Location Hub", "Proxied: University of …", "Audit Passed". 4 (all landlords).
18. **Dashboard wording:** "1 item need you", and "No properties yet" while a draft is showing. 3 (Grace, Folake, Emeka).
19. **Fee note:** it shows 20%/80% but not the naira you receive, amounts have no thousands separators, and rent defaults to Yearly. 1 (Chinedu). Emeka raised the take-home amount too (item 7).
20. **The cookie banner covers the home-page search** on first visit. 2 (Grace, Blessing).
21. **Other one-offs:**
    - "Draft saved about 22 hours ago" didn't update after uploading photos (Chinedu).
    - The welcome notification to a landlord talks about "landlords and tenants" (Grace).
    - The "4 homes available" heading stays above "0 homes" when filters match nothing (Chiamaka).
    - Dashboard "Get started" steps 1 to 5 have no labels (Blessing).
    - No hint why a profile photo matters (Ibrahim).
    - The footer only offers "Landlord sign in" (Ngozi).
    - The home page is about 10,000px tall, a lot on slow data (Ngozi).
22. **Seen in the data, not by testers:** the chat message sent with a rental request is saved without `propertyId` or `propertyTitle`, unlike direct messages (`request-to-rent.tsx`). Emeka's two threads may not show which home they're about. Check on day 2 when he opens Messages.

**Not sure yet: the dashboard stuck on "Loading your dashboard".** 8 of 9 (everyone except Chinedu).
Grey skeleton boxes for 10 to 30+ seconds, sometimes through reloads.
- For Grace, Folake, Emeka and Ngozi it came straight after a bot-check challenge, so it's probably (a) below.
- Tunde, Ibrahim, Chiamaka and Blessing saw it mainly when they opened a dashboard page by its URL. Clicking through from the home page worked.
- Ibrahim's run showed a blocked connection to `apis.google.com` from this test environment (now allowed). The by-URL reports may come from that rather than the app, so treat them as **possibly environment-related**.
- Re-test direct URLs on day 2. If it still happens with the bot check quiet and `apis.google.com` allowed, it's an app bug (auth or profile state not resolving on a cold load).

### (a) Vercel bot-check side effects (not app bugs)

- **"Failed to verify your browser, Code 21"** (Vercel Security Checkpoint). **9 of 9.**
  - Grace and Blessing rated it a blocker.
  - It cleared after 30 seconds to 5 minutes and came back several times per tester.
  - Grace, Folake and Emeka were locked out of the dashboard at the end of their sessions.
- **"Something went wrong. An unexpected error occurred" with `ChunkLoadError: Failed to load chunk /_next/static/...`.** 7 (Chinedu, Emeka, Chiamaka, Tunde, Blessing, Ibrahim, Ngozi).
  "Try again" didn't help; a later reload did. The checkpoint seems to have blocked the script files.
- **Unstyled or half-loaded pages.** 5 (Tunde, Blessing, Ibrahim, Ngozi, Chiamaka). These went away on a proper reload:
  - no CSS, a giant green logo or a photo filling the screen
  - the hero missing its first line ("minus the agent wahala.")
  - a dead menu button, no Sign in button in the header
  - "Loading" buttons that never finish, broken first images
  - "Sign in as Student" doing nothing until a reload (Blessing)
- **Endless loading right after a challenge:** see "Not sure yet" above.

### (b) Test-environment artifacts

- Ibrahim's run saw a blocked connection to `apis.google.com`. It is now allowed; see "Not sure yet" above.
- Tunde, Blessing and Ibrahim had no photo of themselves, so their profiles stay at 80%. That's a gap in the test assets, not the app.
- Only 4 homes exist, so nothing near UNILAG is under ₦50,000/month, and there is no 2-bedroom (Chiamaka, Ngozi). That's test supply, though it is exactly when home alerts (item 5) matter.
- Recordings: the container restarted after the testers finished, which killed the browser driver without a clean stop. **All nine raw recordings survived**, but each file is cut off at the end ("File ended prematurely").
  - Measured against each tester's action log, the lost tail is 2 to 31 seconds: Folake about 31 s, Blessing about 15 s, Emeka about 14 s, the rest under 10 s. Chinedu's recording covers his whole log.
  - `video.mjs` still built all nine videos: 2:52 to 5:02 each, 9.1 MB in all.
  - Screenshots and action logs are complete.

## What worked

- **Photo uploads work now.** All four landlords uploaded 3 or 4 photos with previews and published: 14 photos and 4 live homes, against 0 yesterday.
- **Drafts resumed exactly where each landlord stopped yesterday,** including Grace's and Emeka's step.
- **The public listing page** earned trust from Emeka, Tunde, Ibrahim and Blessing:
  - rent, caution fee, move-in total and lease length laid out clearly
  - "Lodger charges nothing on top"
  - rules and map
- **Messaging works end to end.** 8 messages were delivered, and every one created a notification for the landlord.
- **Requests work.** Both show as Pending, with Edit message, Message and Withdraw.
- **Saving works.** 8 saves, all showing in Saved homes and on the dashboard shortlist.
- **Students noticed and liked:**
  - search and filters, apart from the per-year bug
  - the "renting with a friend" option
  - the FAQ
  - the "essential cookies only" notice
- **Landlords noticed and liked:** the Views counter and the honest fee explanation.

## Pending for day 2

- **Folake:** 3 unanswered messages (Chiamaka on price, Tunde on power and fees, Ngozi on two rooms). She also wants to see her "1 thing to improve".
- **Grace:** 1 unanswered message (Tunde).
- **Chinedu:** 2 unanswered messages (Blessing, Ibrahim). He also needs to finish the Room 5 draft (step 2 of 7, needs bathroom photos).
- **Emeka:** 2 pending rental requests, from Ibrahim and from Blessing, each with a message.
- **Students waiting on replies:**
  - Chiamaka, Ngozi and Tunde: waiting on Folake. Tunde is also waiting on Grace.
  - Blessing: waiting on Chinedu, and on Emeka to accept or decline.
  - Ibrahim: waiting on Emeka to accept or decline, and on Chinedu.
  - Ngozi may send a joint request with her friend.
  - Tunde will request whichever home is clearer about money.
- **Re-check on day 2:**
  - whether dashboard pages load when opened by URL (now that `apis.google.com` is allowed)
  - whether the bot check still fires with the bypass header in place

## Recommended fixes, in order

1. **The false publish error (4/4 landlords).** Load the draft in `DraftLoader` once with `getDoc` (or stop the listener before deleting the draft), and/or let the rule allow read when `resource == null`. Consider not throwing listener permission errors on documents the user has just deleted to the global boundary.
2. **The bot check (9/9).**
   - Confirm the Vercel bypass rule matches every request from the testers, including `/_next/static/*` chunks.
   - Add a one-time automatic reload on `ChunkLoadError` in the error boundary, so a blocked chunk recovers instead of showing "Something went wrong".
3. **The price filter (2).** Normalise rents to per month for filtering, label the filter "per month", and show the monthly equivalent on yearly listings.
4. **Merge and deploy home alerts** from `claude/quirky-faraday-8toraa` (2 asked for it).
5. **Phone privacy (1, but a trust issue).** Make the Settings wording match what really happens, or only share the phone once a request is accepted.
6. **Photos (2 to 4).**
   - Allow several photos per slot, or one free-form uploader.
   - Let the landlord pick the cover.
   - Use one target (3 or 5) everywhere.
   - Offer slots that suit a self-contain.
7. **Review step (4).** Show the real thumbnails and the description, show the naira take-home after the fee, and replace "Location Hub", "Proxied" and "Audit Passed" with plain words.
8. **"Draft for me" (4).** Use the real area, no "and 2 more", and no estate-agent filler for a single room.
9. **Re-test the dashboard by direct URL (8)** with the environment fixed. If it still hangs, debug the auth and profile listener on a cold load.
10. **Smaller fixes:**
    - a landlord verification badge and an explanation of it (1)
    - duplicate a listing (1)
    - an extra-costs field (1)
    - FAQ: what happens to an unanswered request (1)
    - add Mapbox to the privacy policy (1)
    - a confirmation after saving settings (1)
    - put the property on the chat message sent with a request (data)
    - polish: grammar, cookie banner, labels
