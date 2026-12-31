# Listing and landlord verification (proposal)

Status: **agreed**, phases 1 and 2 to build next. Not built yet.

## The problem

Vercel's Bot Protection stays on: it stops crude scripts and floods. But it
cannot answer the question that matters to a student, "is this home real and
is this landlord who they say they are?" It also cannot tell a spam bot from a
tech-minded landlord who automates their own listings, and it already blocks
legitimate users (every AI tester hit "Failed to verify your browser").

So we verify **what is posted and who posts it**, not what kind of browser
sends it. A listing goes live because it passed checks, never because the
sender looked human.

## What happens today

- The landlord's browser writes the listing straight to Firestore
  (`properties`). The only server-side rule is "you own it and it has 3+
  photos" (`firestore.rules`).
- A listing is public the moment it is written.
- Photos can be checked by `/api/moderate-image` (Gemini: safe / relevant),
  but it is advisory: the client calls it, and nothing forces it.
- Any signed-up account can be a landlord; there is no identity, phone or
  ownership check, and no "verified" signal (testers noticed this).
- We already have: Upstash Redis rate limiting (`src/lib/server/redis.ts`),
  admin-only user fields (`banned`, `role`), an admin app (lodger-admin) and
  server routes on Vercel. Firebase stays on the free Spark plan, so no Cloud
  Functions: server logic lives in Next.js API routes.

## Proposed design

### 1. One publish gate on the server

```
landlord (browser, script or API key)
        │  POST /api/properties/publish   (draft id or listing JSON)
        ▼
  ┌─────────────────────────────────────────────┐
  │ Publish gate (Next.js route, Admin SDK)     │
  │  1. who: signed in, not banned, email       │
  │     verified, account trust tier            │
  │  2. how fast: rate limits per landlord/IP   │
  │  3. what: automated content checks          │
  │  4. decide: live / needs review / rejected  │
  └─────────────────────────────────────────────┘
        │ writes properties/{id} with status + verification record
        ▼
  public pages show only status == "live"
  review queue in lodger-admin shows "needs_review"
```

- Firestore rules stop the browser creating or publishing `properties`
  directly; only the server (Admin SDK) can set `status: live` or the
  `verification` fields. Landlords can still edit their drafts freely.
- Edits to price, address or photos of a live listing go back through the gate.
- Every decision is recorded (`listingChecks/{id}`: which checks ran, scores,
  who approved), so we can explain any rejection and audit later.

### 2. Automated content checks (free, run on every publish)

| Check | Catches | How |
|---|---|---|
| Photos safe and relevant | stock/irrelevant/unsafe images | existing Gemini moderation, now enforced server-side |
| Duplicate photos | the same photos reused across landlords or scraped from other sites | perceptual hash (Cloudinary `phash` on upload) compared with existing listings |
| Duplicate text | copy-paste spam listings | normalised text fingerprint across listings |
| Price sanity | ₦5,000/yr bait or ₦50m typos | range per city, school and rent period; outliers go to review |
| Location sanity | homes "near UNILAG" pinned in Abuja | pin within a set distance of the chosen school; address geocodes near the pin (Mapbox) |
| Contact leaks | phone numbers or WhatsApp links in descriptions that pull students off-platform (a common scam pattern) | pattern match; strip or send to review |
| Scam wording | "pay before viewing", "send deposit to secure", agent fees | keyword and AI check |
| Burst behaviour | many listings in minutes from a new account | Redis counters |

Each check returns pass / review / fail with a reason the landlord can read.

### 3. Trust tiers (how strict the gate is)

| Tier | How you get it | What happens when you publish |
|---|---|---|
| **New** | sign up | email must be verified; first listing(s) go to human review; low rate limit |
| **Established** | first listings approved, no reports, account age | passes automated checks → live immediately; spot checks |
| **Verified landlord** | ownership or authority checked (see 4) | live after automated checks; higher limits; badge |
| **Restricted** | reports upheld, failed checks repeatedly | everything to review, or banned |

This is what lets automation in fairly: a script working for an established
landlord publishes as easily as the landlord does by hand, and a fresh
throwaway account can't flood the site no matter how human its browser looks.

### 4. Landlord verification and an honest badge

- **Email**: required to publish (Firebase Auth, free).
- **Phone**: one-time code. Firebase phone auth needs a billing account on new
  projects, so on Spark this is a later step (or WhatsApp/SMS via a provider
  once there is budget).
- **Ownership or authority**: landlord uploads one document (utility bill,
  tenancy/ownership paper, or a caretaker's authority letter) plus a photo at
  the property; an admin checks it in lodger-admin. Documents are stored
  privately and deleted after review.
- **Badge**: "Verified landlord · checked <month year>" appears only after
  that review, links to a page explaining exactly what was checked, and is
  removed if it lapses or a report is upheld. No badge is ever shown on
  anything that wasn't checked (honest-claims rule).
- **Later, with budget**: NIN/BVN identity checks through a Nigerian provider
  (paid per check).

### 5. Students help keep it clean

- "Report this listing" (fake, already let, asked for money before viewing,
  wrong photos) on every listing and chat; reports go to the review queue and
  count against the landlord's tier.
- After a viewing or tenancy, students can confirm "the home matched the
  listing", which feeds the landlord's trust.

### 6. Automation for tech-minded landlords (optional, later)

- Personal API keys created in Settings (hashed in Firestore, revocable).
- `POST /api/v1/listings` uses the same publish gate, the same limits and the
  same checks, so there is no back door.
- Optional: keep Vercel Bot Protection on for the website, but exempt `/api/v1`
  via a firewall rule, because keys and the gate protect it.

## Phases

1. **Publish gate + automated checks + rules lockdown + review queue**
   (`needs_review` listings in lodger-admin, first listing of a new landlord
   reviewed). Free. Biggest win: nothing reaches students unchecked.
2. **Landlord verification + badge + "Report this listing".** Free except
   admin time.
3. **Landlord API keys** for automation.
4. **Paid identity checks and phone codes** when there is budget.

## Decisions (agreed 31 Dec 2026)

1. **First listings:** reviewed by a person only when an automated check flags
   them. New landlords still get low rate limits.
2. **Verified landlord proof:** one document (utility bill, ownership or
   tenancy paper) or a caretaker's authority letter from the owner, plus a
   photo taken at the property, checked by an admin.
3. **Landlord API:** after launch, once real landlords ask.
4. **Reviewer:** the site owner, in lodger-admin. Landlords see "In review,
   usually within 24 hours".

So the build is phases 1 and 2: the publish gate, automated checks, rules
lockdown, review queue, landlord verification with the badge, and
"Report this listing".
