# Day 1: discover, sign up, list, browse

Visual timeline: https://claude.ai/artifact/8HJZ48CiUXJv1AAkn9U1jw

All 8 testers signed up. Chinedu and Emeka (landlords, UNIPORT) published one
listing each; Folake (landlord, UNILAG) could not publish. Students found
homes: Chiamaka, Tunde and Ngozi messaged or requested Lagos demo landlord
Grace Okafor; Blessing messaged Chinedu; Ibrahim found nothing near UNIPORT
(before the landlords' listings appeared). Moods 2-3 of 5. 93 issues:
3 blockers, 31 major, 35 minor, 24 polish.

A first attempt at day 1 was stopped and rerun: the test copy's security
policy blocked the emulator sign-in server (test setup, fixed) and the home
page showed leftover load-test listings (test setup, fixed).

## Fixed during day 1
- Sign-up school list empty, search start-of-name only, "Add school" always
  failed during sign-up (every student) -> built-in Nigerian universities,
  forgiving search, add without an account. Swapped into the copy mid-day.
- Browse search "UNILAG" found 0 homes -> abbreviations match.
- Sign-up account type ignored ?type=landlord visually -> fixed.

## Top open issues
1. Publish fails silently without a map pin; step 2 lets you continue with
   no coordinates (all 3 landlords; Folake blocked). `location.lat undefined`.
2. Money shown in dollars: price filter "$3,000", landlord dashboard "$0"
   (Tunde, Ngozi, Chiamaka, Emeka, Folake).
3. Listing wizard loses or replaces work: own description replaced by the
   auto draft (Chinedu), review shows "0 Assets" after uploading photos
   (Chinedu, Emeka, Folake), reopened draft lost photos/description (Folake).
4. Generated lease: "Landlord: Nill", leftover {{placeholders}}, assumes
   monthly rent, deposit never asked (Chinedu, Emeka, Folake).
5. After creating an account you must sign in again (5 testers).
6. Signed-in browse count doesn't match the cards shown; blank until reload
   (Blessing, Tunde, Ngozi).
7. Floating help button covers "Sign in to request", Back and price (4 testers).
8. Missing Nigerian context: no generator/prepaid meter/borehole amenities,
   no hostel type or multi-room listing, no caution fee, rent period unclear
   (monthly vs yearly) (most testers).
9. Fee wording contradicts itself between step 1 and the landlords page (Folake).
10. Sign-up let passwords that don't match through (Ibrahim).

Not real bugs: grey maps (sandbox blocks OpenStreetMap tiles); "empty green
box" in the headline (screenshot taken mid-animation).

## Waiting for (day 2)
- Grace Okafor (demo landlord, not a tester) to reply to Chiamaka, Tunde, Ngozi.
- Chinedu to reply to Blessing about rent period and a viewing with her father.
- Folake to finish publishing her listing.
