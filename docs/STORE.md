# Buying currency, daily videos and social gifts

wyatt's request, 2026-12-28. Data in `content/monetization.ts` (packs, accounts) and
`content/config.ts` (`AD_SLOTS` and friends). Rules in `engine/store.ts` and
`engine/adOffers.ts`, the store itself in `platform/purchases.ts`, UI in `StoreCards.tsx`.

## Packs (The Treasury, in the Agora)
- Each holds hours of the player's own output, so it is worth the same in every age.
  The button shows the amount, and the player never gets less than it said.
- Credits and Research only. **Never Kardashev Points** (leaderboard) **or launches**.
- **Bought Credits can't buy Catapult launches or trade on the Market.** The first is a
  random draw (guideline 3.1.1 wants odds disclosed for paid ones), the second a gamble on
  a moving price, and 1.0 was once rejected over the gambling declaration. `store.paid` is
  what's left of them; earned Credits are spent first. Anything new with a random outcome
  must check `earnedCredits`.
- A pack appears only once the store returns a price. No products, no shelf, no dead button.
- A transaction is finished with the store only after it's paid out **and saved**, and its id
  is kept so it can't pay twice. Interrupted or approved-later ones arrive on the next launch.
  `autoFinishTransactions: false` in `capacitor.config.ts` is part of this.
- Dependency: `@capgo/native-purchases` 8.x (major follows Capacitor's). StoreKit 2 and Play
  Billing behind one bridge, no server or account, unlike RevenueCat.
- No receipt server. Fine for a single-player game; don't build anything competitive on it.

### To switch on (account holder)
1. App Store Connect → Business: Paid Apps Agreement, bank and tax forms.
2. App Store Connect → the app → In-App Purchases: one **Consumable** per id in `PACKS`,
   with a price, a name, a description and a review screenshot. Submit them with the build.
3. In Xcode: Signing & Capabilities → + In-App Purchase. Test with a Sandbox account.
4. Play Console: the same ids as one-time products.
5. Rewrite the App Review notes and listing, which say "no purchases", and re-check the age
   rating questions with the Catapult in mind (docs/APP_STORE.md).

## Videos with a daily allowance
`currency`: 3 a day, 20 minutes apart, 20 minutes of output as Credits or research.
`launch`: 3 a day, 30 minutes apart, one Catapult launch, offered when none are ready. The
odds are the same. Both reset at local midnight and count toward the Patron.

## Social gifts
One gift per account, for **visiting**. Nobody can tell the game who followed, and Meta's
policy forbids rewarding a like or implying one will be, so the copy never offers a reward
for following. Set the `url`s in `SOCIALS`; an account without one isn't shown.

## Preview builds
`VITE_PREVIEW=1` pretends every video was finished and every purchase went through.
