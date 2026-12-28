# Daily videos, the Patron button and social gifts (1.0.6)

wyatt's request, 2026-12-28. Tuning in `content/config.ts` (`AD_SLOTS` and friends),
accounts in `content/monetization.ts`, UI in `GiftCards.tsx`, `PatronCard.tsx`, `CrewPanel.tsx`.

- **Daily videos** (`engine/adOffers.ts`). `currency`: 3 a day, 20 minutes apart, 20 minutes
  of output as Credits or research. `launch`: 3 a day, 30 minutes apart, one Catapult launch,
  offered when none are ready; the odds are the same. Both reset at local midnight.
- **The Patron** has a ×2 button in the courtyard until both gifts are won.
- **Social gifts** (`engine/socials.ts`). One per account, for **visiting**. Nobody can tell the
  game who followed, and Meta's policy forbids implying a like is rewarded, so the copy never
  offers anything for following. Set the `url`s in `SOCIALS`; an account without one is hidden.
- **Real-money packs are not in this release.** They wait on the `store-ads-social` branch:
  Research first, Credits after Apple has approved that.

## Trying it on a phone
`npm run native:phone` (Mac) builds with Google's test ads and opens Xcode. Never watch live
ads on your own account. **Never submit that build:** make the real one with
`npm run native:ios` and a higher build number.

`VITE_PREVIEW=1` makes a browser preview where every video counts as finished.
