# Listing and landlord verification

Status: **phases 1 and 2 built** (branch `claude/listing-verification` in
this repo and in lodger-admin), not yet deployed. See [As built](#as-built)
for what exists and the owner's to-dos before it works live. Phase 3
(landlord API keys) comes after launch; phase 4 when there is budget.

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
- Photos can be checked by `/api/moderate-image` (an AI check: safe / relevant),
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
| Photos safe and relevant | stock/irrelevant/unsafe images | the existing AI photo check, now enforced server-side (built with the Claude API, see As built) |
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

## As built

### How a listing is published

1. The wizard saves its draft, then calls `POST /api/properties/publish`
   with `{ draftId }`. The editor calls the same route with
   `{ propertyId, changes }`. Browsers can no longer write listings
   directly (`firestore.rules`).
2. The route (`src/app/api/properties/publish/route.ts`) checks the
   caller is a signed-in landlord with a **verified email** (403
   `auth/email-not-verified`, shown with a "Resend verification email"
   button), not banned, and within their **publish limit**.
3. It validates the listing with the wizard's schemas (at least 3 photos,
   all from the landlord's own upload folder), runs the checks
   (`src/lib/server/listing-gate.ts`) and writes `properties/{id}` with
   the Admin SDK:
   - `moderationStatus`: `live`, `in_review` or `rejected`
   - `verification`: `{ checkedAt, decidedBy: 'checks' | 'admin', decidedAt, reasons[], photoCheck: 'run' | 'not_run', videoCheck?: 'run' | 'not_run' }` (`videoCheck` only when the listing has videos)
   - `landlordVerifiedAt`: copied from the landlord's badge, for cards
4. The wizard shows "Your listing is live", "In review, usually within 24
   hours" or "Your listing needs changes" with the reasons. Landlords see
   the same on their listings page, the listing's page and the editor.

Edits to rooms, amenities, lease or availability save directly
(allowed by the rules) and don't re-run the checks. Edits to rent,
currency, rent period, address or pin, photos, videos, title, description
or rules go through the route; they are checked again when something new
is added (removing or reordering photos or videos saves without a check).
Whether a yearly listing accepts monthly instalments (`monthlyInstalments`)
also goes through the route, because card payments are priced from it, but
changing it alone saves without a check; the route turns it off when the
rent period is monthly. A listing an admin held or
rejected goes back to the review queue when it is saved again, never
straight to live.

### The checks

Pure functions in `src/lib/listing-checks/` (tested in `checks.test.ts`, `media-review.test.ts`
and `decision.test.ts`). Each returns pass, review, fail or not run with a
reason the landlord can read.

| Check | File | What it does |
|---|---|---|
| Photos | `photos.ts`, `media-review.ts`, `src/lib/server/image-moderation.ts` | The Claude API looks at all the new photos and video frames in **one request** per publish or checked edit (see [The media check](#the-media-check)). Unsafe: fail. Not a home, or a stock photo, advert, screenshot or watermark: review. The check declined or gave no usable answer: review ("couldn't decide"). No key or an API error: **not run**, recorded and shown in the queue, never blocks. Results are cached per photo URL. |
| Videos | `videos.ts`, `src/lib/media/cloudinary-urls.ts` | Three frames of each video (at 10%, 40% and 70%), grabbed by Cloudinary, in the same request. Any unsafe frame: fail. No frame showing the home, or an advert/watermark: review. Couldn't decide: review. A video whose frames can't be read (still processing, not on our Cloudinary): **not run**. Only listings with videos get this check. Cached per video URL. |
| Duplicate photos | `photos.ts` | 64-bit dHash per photo, indexed in `listingPhotoIndex` (4 bands). A photo within 5 bits of another landlord's photo: review. |
| Duplicate text | `text.ts` | Fingerprint of the normalised description (80+ characters) in `listingTextIndex`. Same text as another landlord's listing: review. |
| Price | `price.ts`, `src/config/listing-price-ranges.ts` | NGN ranges per school, then city/state, then national. Zero or negative: fail. Outside the range: review. Other currencies: not run. |
| Location | `location.ts` | No map pin: review. Pin more than 25 km from the named campus: review. Unknown campus: the pin must be in Nigeria. |
| Contact details | `text.ts` | Phone numbers, WhatsApp, Telegram, emails or "call me on" in the text: review (keep contact in Lodger). |
| Scam wording | `text.ts` | "Pay before viewing", "send the deposit to secure it", and similar: review. |
| Burst | `trust.ts` | More than 2 new listings in 10 minutes: review. |
| Trust | `trust.ts` | Landlords with 2+ upheld reports: review. |

**Decision** (`decision.ts`): any fail → rejected; else any review →
in_review; else live. A listing that an admin held or rejected stays in
review after an edit.

**Limits** (Upstash Redis, `src/lib/server/rate-limit.ts`): new listings
per 24 hours are 3 for accounts under 14 days old, 10 for established
accounts, 30 for Verified landlords and 2 for landlords with 2+ upheld
reports. Checked edits: 20 per hour. Without Redis the limits and the
burst check are skipped (as for the site's other limits).

### The media check

`src/lib/server/image-moderation.ts` is the only file that knows the
provider; the gate and the checks see `reviewMedia()` and its result
(reviewed, undecided or not run).

- **Request:** one `beta.messages.create` call per publish or checked edit,
  with every photo not checked before and three frames of every new video,
  each after a label ("Image 3: listing photo 3.", "Image 9: frame of
  listing video 1, 40% of the way through."). Photos in the landlord's own
  Cloudinary folder go **by URL**, as a 1024px JPEG copy
  (`w_1024,h_1024,c_limit,q_auto,f_jpg`); other photos (older storage), and
  copies Cloudinary can't make, go as the downloaded bytes, resized, EXIF
  removed. Video frames are Cloudinary URLs such as
  `.../video/upload/so_40p,w_1024,h_1024,c_limit,q_auto/v123/lodger/properties/<uid>/.../video-1.jpg`,
  built only for videos in the landlord's own folder on our cloud. The
  server fetches each copy once first, which makes Cloudinary create it and
  proves it exists.
- **Model:** `ANTHROPIC_MODERATION_MODEL`, default `claude-opus-5-6`, at
  effort `low`, with a JSON-schema structured output: per image `index`,
  `safe`, `shows_home`, `stock_or_watermark` and a short `reason` the
  landlord can read. Server-side refusal fallback is on
  (`server-side-fallback-2026-07-01`, `fallbacks: "default"`).
- **Outcomes:** a refusal, a cut-off answer (`max_tokens`) or an answer that
  doesn't match the schema twice (`schema_enforcement_failed` or bad JSON;
  asked again once) → **review**, "Automatic photo check couldn't decide".
  No `ANTHROPIC_API_KEY`, a rate limit, a rejected key, an outage or a
  timeout (40 s, no automatic retries, so the route stays within Vercel's
  60 s) → **not run**. The API never blocks publishing.
- **Upload-time check:** `/api/moderate-image` sends one photo (resized to
  1024px, EXIF removed) through the same function while the landlord
  uploads. It is advisory: if it can't run or decide, the upload carries on
  and the publish gate checks the photo anyway.
- **Logs:** each call logs the image count, input and output tokens, the
  stop reason and the model that answered (Vercel function logs), never
  the images.

### Cost of the media check

An image costs about width × height / 750 input tokens: ~1,050 for a
1024×768 photo, ~800 for a 1024×576 video frame, plus ~700 tokens of
instructions. The answer is ~55 output tokens per image plus some thinking
(it can't be turned off on these models; effort `low` keeps it short).
Only new photos and videos are sent, so most edits cost little or nothing.

| Listing | Input / output tokens | `claude-opus-5-6` ($4 / $20 per M) | `claude-haiku-5-5` ($0.10 / $0.50 per M) |
|---|---|---|---|
| 3 photos (the minimum) | ~4k / ~0.6k | ~$0.03 | ~$0.001 |
| 8 photos + 1 video (typical) | ~12k / ~1.1k | ~$0.07 | ~$0.002 |
| 20 photos + 5 videos (the most) | ~34k / ~2.7k | ~$0.19 | ~$0.005 |

An unusable answer that is asked again doubles that listing's cost. The
upload-time check adds about **$0.01 per photo uploaded** on
`claude-opus-5-6` (~1.8k / ~0.3k tokens), so a typical new listing costs
about $0.15 in all on the default model. Setting
`ANTHROPIC_MODERATION_MODEL=claude-haiku-5-5` cuts this about 30 times, at
some cost in judgement (Haiku has no server-side refusal fallback, so its
declines go to review). These are estimates; the logged token counts give
the real figures.

### Collections and fields

| Where | Who can read / write | What |
|---|---|---|
| `properties/{id}` | Anyone reads. Landlord updates non-checked fields only. Only the server creates. | `moderationStatus`, `verification`, `landlordVerifiedAt` are server-only. A listing with no `moderationStatus` (from before the gate) counts as live. |
| `listingChecks/{id}` (+ `runs/{runId}`) | Server and admins only | Latest result of every check (with details for the reviewer), trust tier, photo and video caches (`photos`, `videos`), `photoReview` / `videoReview` (run / not_run), who reviewed it. One `runs` doc per publish or checked edit. |
| `listingPhotoIndex/{band}_{hex}`, `listingTextIndex/{fp}` | Server and admins only | Duplicate indexes. |
| `reports/{propertyId}_{uid}` | Server and admins only | Report this listing: `reason` (fake, already_let, money_before_viewing, wrong_photos, other), `note`, `source` (listing or chat), `status` (pending, dismissed, upheld). |
| `verificationRequests/{id}` | Owner reads their own. Server and admins write. | `documentType`, `document` and `propertyPhoto` as `{ publicId, resourceType, format }` of **private** Cloudinary files (never a URL), `status`, `reason`. |
| `users/{uid}.verifiedLandlord` | Public, server-only | `{ checkedAt }`: the Verified landlord badge. |
| `users/{uid}/private/details.upheldReports` | Owner reads, server-only | Count of upheld reports. |

Public listing reads are still open in the rules: Firestore can't query
"moderationStatus missing or live". Every public page, search, similar
homes, bookmarks, the sitemap and home alerts filter with
`isListingLive()`, and the listing page hides held listings from everyone
but their landlord. Once every listing has a `moderationStatus` (a one-off
backfill setting `live`), the read rule can be tightened to
`resource.data.moderationStatus == 'live' || owner || admin`.

### Routes

| Route | App | What |
|---|---|---|
| `POST /api/properties/publish` | main | The publish gate. |
| `POST /api/reports` | main | Report this listing (signed in, 5 per hour). |
| `POST /api/verification/sign` | main | Signs a private Cloudinary upload into `lodger/verification/{uid}`. |
| `POST /api/verification/submit` | main | Creates a verification request after checking the files exist in the landlord's folder. |
| `POST /api/properties/moderation-refresh` | main | Refreshes public listing pages (and sends home alerts when a listing goes live). Needs header `x-lodger-admin-secret: $LISTING_REFRESH_SECRET`. |
| `/review` | admin | Review queue: held listings with check results and photos, and open reports. |
| `/verification` | admin | Verification requests with 10-minute signed links to the files. |
| `POST /api/listings/decide` | admin | Approve (live) or reject with a reason. |
| `POST /api/reports/decide` | admin | Dismiss, or uphold and hold / take down the listing, optionally removing the badge. |
| `POST /api/verification/files` | admin | Short-lived signed links to a request's private files. |
| `POST /api/verification/decide` | admin | Approve (sets the badge) or reject; deletes the files from Cloudinary. |

All admin routes check the caller with `requireAdmin` (admin@lodger.com
with a verified email, or a doc in `admin_users`).

### How to review (the owner, within 24 hours)

1. Sign in to lodger-admin and open **Review queue**.
2. For each held listing, read the amber and red checks, look at the
   photos and open the listing. **Approve** puts it live and notifies the
   landlord (and matching students' home alerts). **Reject** needs a
   reason the landlord can act on; they see it on the listing and get a
   notification, and when they fix and save it, it comes back here.
3. For each report, **Dismiss**, **Uphold: hold for review**, **Uphold:
   take down** (with a reason), or **Take down + remove badge**. Upheld
   reports count against the landlord. The reporter is told the outcome.
4. Open **Verification**. Click **View files** (links last 10 minutes).
   Check the document shows the landlord owns or may rent the home, the
   name matches (or the letter names them as caretaker), and the photo
   was taken at the property and matches their listings. Approve or
   reject with what to send instead. The files are deleted either way.

The badge reads "Verified landlord · checked <Month YYYY>" and links to
`/verified-landlords`, which says exactly what was and wasn't checked.

### Owner to-dos before it works live

1. **Deploy the Firestore rules** from the main repo: `npm run deploy:rules`.
   Do this at the same time as the main-site deploy: the new rules block
   the old browser publishing, and the new site needs the new routes.
2. **Vercel, main site**: set `ANTHROPIC_API_KEY` (an API key from the
   Claude Console, platform.claude.com, in the organization you already
   pay for) so photos and videos are checked (without it listings publish
   with "photos not checked"). Optional: `ANTHROPIC_MODERATION_MODEL`
   (default `claude-opus-5-6`; that model needs the organization's default
   30-day data retention, so under zero data retention use
   `claude-opus-5-5`, or `claude-haiku-5-5` to pay much less). Delete the
   old `GOOGLE_GENAI_API_KEY` / `GEMINI_API_KEY` / `GEMINI_MODEL`
   variables, which nothing reads any more. Also `LISTING_REFRESH_SECRET` (32+ random characters); check
   `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` and the
   `CLOUDINARY_*` keys are set.
3. **Vercel, lodger-admin**: `MAIN_SITE_URL` (the main site, no trailing
   slash), the same `LISTING_REFRESH_SECRET`, `NEXT_PUBLIC_MAIN_SITE_URL`
   and the main site's `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
   `CLOUDINARY_API_SECRET` (see lodger-admin's `.env.example`).
4. **Cloudinary**: no change needed for private uploads (they are signed
   by the server). Check Settings > Security: leave "Strict transformations"
   off (the default): the media check asks Cloudinary for resized copies
   and video frames on the fly. With it on, photos are still checked (sent
   as bytes) but video frames can't be made, so videos show "not run".
   Leave the rest as it is, and make sure PDF delivery is allowed ("Allow delivery of PDF
   and ZIP files") if you want to open PDF documents in the queue. Files
   live in `lodger/verification/<uid>` and are deleted after each decision;
   if the queue says a delete failed, remove them there by hand.
5. **Admin login**: sign in to lodger-admin as admin@lodger.com with its
   email verified, or add your uid to `admin_users`.
6. Optional: run the one-off backfill (`moderationStatus: 'live'` on every
   existing listing) and tighten the properties read rule, as described
   above.

### Tests

- `npx vitest run`: the checks and the decision (`src/lib/listing-checks/*.test.ts`),
  the Cloudinary copy and frame URLs (`src/lib/media/cloudinary-urls.test.ts`),
  and the media check with the SDK mocked, no real API calls
  (`src/lib/server/image-moderation.test.ts`: safe, unsafe, not a home,
  stock, refusal, cut-off answer, schema failure, no key, API errors).
- `npm run test:rules`: `tests/rules/listing-verification.test.ts` against
  the Firestore emulator (needs Java): listings can't be created or
  moved to live by browsers, checked fields are server-only, landlords can
  still edit the rest, tenants can still release a home, the new
  collections are closed, and users can't give themselves the badge.

### Known gaps

- Videos are checked from three still frames, not watched: something shown
  only between the frames isn't seen. Reports from students cover the rest.
- The photo and video checks are skipped without `ANTHROPIC_API_KEY`, and the limits and
  burst check without Redis; both are recorded, neither blocks.
- Verification files are checked by a person only (no automatic document
  reading). Decision 2 keeps it that way for now.
