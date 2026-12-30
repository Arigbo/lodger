# Day 2: second look, messaging, editing

Visual timeline: https://claude.ai/artifact/A9cAE2sW9JYpFPZJmq3xGN

All 9 testers (Grace Okafor, the demo landlord, joined today) finished.
Moods: Ngozi 4; Chiamaka, Chinedu, Emeka, Folake, Grace, Ibrahim, Tunde 3;
Blessing 2. 91 issues: 0 blockers, 36 major, 34 minor, 21 polish.

Folake published her Akoka self-contain (first result for University of
Lagos). Grace agreed a Saturday viewing with Ngozi. Chinedu and Emeka
answered Blessing and Ibrahim. No rental request has been accepted yet:
the lease generator blocks it (see 2).

## Fixed during day 2 (in the next build)
- Maps switched to Mapbox (token needed: NEXT_PUBLIC_MAPBOX_TOKEN); address
  search drops the pin; the location step won't continue without a pin, so
  publishing can't fail silently; coordinates saved as null when missing.
- Test setup: testers told the photo gallery is shared between landlords.
  "Same photos on two listings" (Blessing, Ibrahim, Chinedu, Emeka) came
  from this, not the app. A real gap remains: no way to report a listing.

## Top open issues
1. Price filter caps at "NGN 3,000" / "$3,000" and switches itself on when
   choosing a school, bedrooms or an amenity, hiding every home; slider only,
   can't type a naira budget (Ibrahim, Ngozi, Tunde, Chiamaka, Blessing).
2. Lease generator writes "Landlord: Nill / Tenant: Nill" even with a legal
   name saved; a lease template is required to accept, so no request can go
   through (Grace, Chinedu, Emeka, Folake).
3. Edit listing won't save: property type goes blank ("Invalid enum value
   ... received ''"), area 0 rejected though publishing allowed it, errors
   shown far up the page, "unsaved changes" on open (Chinedu, Emeka, Grace,
   Folake).
4. Draft loses photos, description and lease overnight; reopens at an
   earlier step (Folake, second day running).
5. No deposit, fees, lease length or rent period; rent shown only per month
   though Choba landlords charge yearly (Ibrahim, Tunde, Blessing, Chinedu).
6. Unlabelled "example photo" shown to students on listings with fewer than
   3 photos (Grace). Breaks the honest-claims rule.
7. Signed-in browse says "6 homes" but shows 2-4 with a hidden region
   filter (Ibrahim, Tunde, Blessing); City filter "Akoka" finds 0 while
   search finds them (Chiamaka); no sort (5 testers).
8. Share: "Property Deployed!" shown to students, localhost link, no
   WhatsApp, "Link copied" while copy failed (Ngozi, Emeka, Folake).
9. Notifications don't mark as read (Ngozi, Tunde); chat doesn't show which
   listing it's about (Ibrahim, Chiamaka, Emeka); no unsend.
10. "Connect with Stripe" does nothing (Emeka); no payout timing or
    Nigerian bank info; no listing view count.
11. Missing Nigerian amenities: borehole, generator, prepaid meter (Emeka;
    also day 1).
12. Help button covers buttons (Blessing, Emeka, Folake); gallery close and
    next buttons hidden at 360px (Chiamaka).

## Not app problems
- Grey maps: the sandbox blocked map tiles. api.mapbox.com is now allowed;
  real maps need the Mapbox token in the test copy.
- Grace's message to the wrong student: the test browser clicked a list
  that had just reordered.

## Better than day 1
School search (UNILAG, UNIPORT, Choba, Akoka) works everywhere; sign-in
goes straight to the dashboard; landlord dashboard in NGN; Folake could
publish; landlords and students are talking.
