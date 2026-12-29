# 1.0.5: the first 10 minutes

Tested December 26, 2026, on commit `4097a32` plus the fixes below. Nothing is committed, pushed or released.

**How:** a scripted player used the real buttons for 10 real minutes from a clean save, at iPhone 16-ish size (390×844) and iPhone SE size (375×667), in Chrome's engine. Ads came from a fake ad SDK, so no real or live ads were requested. Not tested on an iPhone or in the Simulator.

## Fixed

Each was reproduced on the current build first.

### 1. On small phones, the tutorial covered the first Buy button
- **Before:** on 375×667 and 360×640 the first tip covered 100% of "Buy 1" and never moved. On 320×568 only 11% could be tapped. The way out was closing the tip with ✕, or tapping the sliver of "Max" still showing. A scripted run that did neither had bought nothing after 90 seconds.
- **Cause:** the tip hid the generator from the tutorial's own "can this be seen?" check, so it kept itself in the wrong place.
- **After:** 100% tappable on six of seven sizes, 89% on 320×568. See `first-buy-before-after.jpg`.

### 2. The "open the Lab" tip landed on Buy buttons mid-purchase
- **Before:** it appeared after about 40 seconds of play, over an open Power Sources sheet. It fully covered a Buy 1 button on four of six sizes, 78% of one on 320×568, and the edges of two on 390×844.
- **After:** it waits until the sheet is closed. 0% covered on all six.

### 3. If Google's ad code never answered, the away screen locked
- **Before:** stuck on "Loading…" with both buttons dead for the full 45 seconds tested. Every other ad button was dead too, until the app was closed. The earnings themselves were safe.
- **After:** it gives up after 20 seconds at most and pays the bonus, which is the existing rule for "no ad available". The consent check gets 8 seconds, then uses the existing fallback.
- **Side effect:** an ad that takes over 20 seconds to load is skipped and the reward is paid anyway.

## Worked correctly

| Check | Result |
|---|---|
| First generator | 6.5 s on the big phone |
| First research | about 45 to 50 s |
| First automation | about 5 min; buys by itself, pauses, stays paused after reopening |
| Reopen after 5 min, 4 h, 20 h | Correct summary, capped at 8 h, never paid twice |
| Phone clock set backwards | Nothing lost or gained |
| Ad watched | Bonus paid once |
| Ad closed early | No bonus, normal earnings kept, button works again |
| No ad, or ad fails to show | Bonus paid once, not counted for the Patron |
| Left the app during an ad | Time away credited, bonus paid once |
| Errors in the 10-minute runs | None |

## Checks
- A second clean 10-minute run at iPhone SE size, on the fixed build: first generator in 6.3 s, no blocked taps, no errors.
- 345 tests pass (21 new). Types, lint and the production build are clean.
- 10 of the new tests fail on the release code, as they should. The rest guard behavior that already worked, or the new tip rules.

## Your call, not changed
- **Auto-buy spends the away earnings at once.** After 3 hours away the screen said +627K Credits. Two seconds later 66K was left: the auto-buyer had bought 30 Biscuit Kneaders behind that screen. This is economy, so I left it.
- **Closing an ad early says nothing.** The screen just closes.
- **"Biscuit Kneader" is cut off** to "Biscuit Knea…" once its Auto button appears.

## Still needs an iPhone
Use a build with test ads on. Never tap live ads on your own app.

1. **First purchase on an iPhone SE or similar:** buy the first generator without closing the tip.
2. **A test ad, three ways:** watch it all, close it early, and try it in airplane mode. The away screen must always let go.
3. **A weak signal:** "Loading…" should end within about 20 seconds.
4. **The storm video:** when the ad closes, is the ×3 bolt still running? If iOS keeps the game going under the ad, its 25 seconds drain unseen. In the browser, a 20-second ad ending left 5.
5. **Close and reopen:** leave for over 2 minutes, then again after swiping the app away.

## Files
`src/platform/ads.ts`, `src/ui/coach.ts` (new), `src/ui/components/TutorialLayer.tsx`, `src/ui/App.tsx`, `tests/adHang.test.ts` (new), `tests/coach.test.ts` (new), and short notes in `docs/TUTORIAL.md` and `docs/NATIVE.md`.
