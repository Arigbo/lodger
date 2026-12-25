# Competitor scout notes (Nigeria)

Read on 2026-12-25 with `/seed-scout`. The counts are in `competitors.json`;
these notes are what the 1-2 star reviews actually say, read by hand,
because the keyword themes left most of them untagged. Paraphrased, no
reviewer names. The full texts stay local in `seed/reviews/` (not committed);
re-fetch them with `scout.py reviews APP_ID --country ng --write`.

| Rival | App Store | Low / read | What the low reviews say |
| --- | --- | --- | --- |
| Nigeria Property Centre (1125813120) | 4.1, 154 ratings (NG) | 10 / 27 | Fake agents and scam listings (2), a confusing redesign and navigation bugs (4), posting down for months (1), agents objecting to NGN 6,000 a month for one listing (1) |
| Propertypro (1454644337) | 2.9, 21 ratings (NG) | 6 / 7 | Fraud by unchecked agents, reports ignored (3); the registration code never works (2); app won't open (1) |
| Roomie (1129907996) | 4.6, 10,729 ratings (US) | 81 / 100 | Pays to read or send messages, then fake or bot profiles and no replies; billing after cancelling; bugs and weak filters. Only the 100 most recent were read (Apple throttled page 3) |
| Amber (6447250749) | 4.8, 71 ratings (NG) | 1 / 23 | Too few low reviews to say anything; left out of the comparison |

**Comparison:** `competitors.json` compares the two Nigerian apps only. Roomie
(a US roommate app, read from the US store) was dropped from it on
2026-12-25 so the deck's competition slide shows Nigerian rivals; its
findings stay in the table above.

**The gap:** both Nigerian property apps draw "scam" and "fake agent"
complaints, and reviewers say reports change nothing. Lodger's pitch is
verified homes near campus, so verification of landlords and listings is the
story, provided the product really does it.

**Still to do:** each rival's fees from its own pricing page
(`scout.py pricing APP_ID --note "..." --source URL --write`). A fee without
a link stays out of the plan.
