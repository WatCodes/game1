# Shipping Electric Cats as a native app

The web build in `dist/` **is** the app. Capacitor only wraps it in a native
shell, so nothing here changes how the game is written — and the PWA on Cloudflare
Pages keeps working exactly as it does today.

> **Submitting to the App Store?** Follow [APP_STORE.md](APP_STORE.md) — it's the
> ordered runbook (accounts, privacy answers, review notes, blockers). This file is
> the native-build reference it points at.

Nothing in `src/` imports a native **SDK** at build time. Plugins are reached by
their registered name through the Capacitor bridge (`src/platform/native.ts`),
so:

- the web bundle never ships ad code — no plugin JS, no web stub,
- the bridge no-ops off native, so the PWA is unaffected.

> **Corrected.** This used to claim `npm run build` works with none of the native
> packages installed, because plugins were reached via a dynamic
> `import(/* @vite-ignore */ name)`. That could never work in a shipped build:
> Vite left the bare specifier verbatim, and a WebView cannot resolve
> `@capacitor-community/admob` as a URL. Every ad threw
> `Failed to resolve module specifier`, was swallowed by a `catch`, and reported
> `unavailable` — which still grants the reward, so the failure was invisible
> right through TestFlight.
>
> `src/platform/native.ts` now imports `registerPlugin` from `@capacitor/core`
> and proxies by name. `@capacitor/core` is therefore a real build-time
> dependency. It is the bridge, not an SDK: a few KB of plumbing with no ad code
> in it. The web bundle stays free of the plugin itself.

---

## 1. What you need (only you can create these)

| Thing | Cost | Needed for |
|---|---|---|
| Apple Developer Program | $99/yr | iOS bundle id, signing, TestFlight, App Store |
| Google AdMob account | free | real rewarded-ad unit ids |
| Google Play Console | $25 once | Android release (skip if iOS-only) |
| A **Mac with Xcode** | — | iOS builds cannot be produced on Windows |

Android can be built on Windows with Android Studio. iOS cannot — that is an
Apple restriction, not a project one.

## 1b. You probably don't need to buy a Mac

`codemagic.yaml` builds both apps in CI. Codemagic's iOS machines **are** Macs,
so the pipeline runs `npx cap add ios` itself — the native shells are generated
per build and never committed (they're in `.gitignore`).

1. Sign in at [codemagic.io](https://codemagic.io) with GitHub, add `WatCodes/game1`.
2. It picks up `codemagic.yaml` automatically. Run the **Android** workflow first —
   it needs no accounts at all and produces a sideloadable debug APK.
3. For iOS: Codemagic UI → *Teams → Integrations → App Store Connect*, add your
   API key, then uncomment the `ios_signing` / `integrations` block in
   `codemagic.yaml`. Until then the iOS workflow fails at signing **by design**;
   everything before that step still verifies.

Both workflows run typecheck, lint and the test suite before building, so a
broken build never reaches a device.

> **This has now happened for iOS.** `ios/` is committed, because
> `App/App/Info.plist` carries the AdMob `GADApplicationIdentifier` by hand and a
> fresh `cap add ios` would not recreate it. `android/` is still gitignored and
> still generated per build.

## 1c. Xcode Cloud — the third CI, and the one that actually matters

There is also an **Xcode Cloud** workflow (`App | Default | Archive - iOS`),
configured in App Store Connect rather than in this repo. It triggers on pushes
and archives straight to TestFlight.

**Why it's worth preferring over the local Mac:** Xcode Cloud runs on Apple's
own machines with a current Xcode. The Mac this was set up on is a 2018 Intel
MacBook Pro, which tops out at **Xcode 26.3** — Xcode 26.4+ requires macOS Tahoe
26.2, which Intel cannot run. Since Apple has required the iOS 26 SDK for all
App Store uploads since 2026-04-28, that machine is roughly one release cycle
from being unable to ship at all. Xcode Cloud has no such ceiling.

**The catch, and why `ci_scripts/` exists:** Xcode Cloud clones the repo and runs
`xcodebuild` directly — it never runs npm. But the iOS shell uses Swift Package
Manager, and `ios/App/CapApp-SPM/Package.swift` references the Capacitor plugins
by relative path into `node_modules/`, which is gitignored. Without a hook the
build fails before compiling anything:

```
Could not resolve package dependencies: the package at
'/Volumes/workspace/repository/node_modules/@capacitor/status-bar'
cannot be accessed (... doesn't exist in file system)
```

`ci_scripts/ci_post_clone.sh` fixes this: installs Node, `npm ci`, `npm run
build`, `npx cap sync ios`. It is the Xcode Cloud equivalent of the dependency
and web-build steps `codemagic.yaml` performs for Codemagic.

> The script is duplicated at `ios/App/ci_scripts/ci_post_clone.sh`, which
> forwards to the root copy. Xcode Cloud looks for `ci_scripts/` either at the
> repository root or beside the Xcode project, and the documentation on which is
> ambiguous. Once a build log shows which one fired, delete the other.

**Three CI systems now exist** — Codemagic, Xcode Cloud, and Cloudflare Workers
for the web build. Only the last is verified green. Worth consolidating.

There is now a fourth, and it is the only one that has actually shipped anything:
**GitHub Actions** (`.github/workflows/pages.yml`) publishes the privacy and
support pages to GitHub Pages. It is unrelated to the app build and is not a
candidate for consolidation.

### Status as of the 1.0 submission (2026-08-12)

**Every build that has reached App Store Connect was archived locally**, on the
Intel Mac, in Xcode. Builds 1, 3, 5, 6 and 7 all came from there; build 7 is the
one submitted for review. Xcode Cloud has never produced the shipped artifact.

**Xcode Cloud still does not export a distributable archive.** It exports
Development / Ad Hoc and warns. This was worked around rather than fixed, and the
workaround has a consequence worth knowing before anyone revisits it: signing is
committed as **manual** in `project.pbxproj` —
`CODE_SIGN_STYLE = Manual`, `CODE_SIGN_IDENTITY = "Apple Development"`, and
`PROVISIONING_PROFILE_SPECIFIER[sdk=iphoneos*] = "Electric Cats App Store"`.

That profile name has to resolve on whatever machine builds, so a fresh checkout
on a different Mac — or an Xcode Cloud runner — will not sign until that profile
exists there. Anyone switching to Xcode Cloud should expect to revisit the signing
block, not just the `ci_scripts/` hook.

> `CODE_SIGN_IDENTITY` reads oddly for a store build. "Apple Distribution" was
> tried first and Xcode rejected it as conflicting; "Apple Development" is what it
> asked for and what archives successfully. Don't 'correct' it without testing an
> actual archive.

**Do not re-archive while a version is Waiting for Review.** App Store Connect is
explicit: submitting a new build requires removing the version from review first.
Metadata edits are fine; builds are not.

## 2. One-time setup (only if building locally)

```bash
npm run native:install     # capacitor core/cli/ios/android + admob plugin
npx cap add android        # on Windows or Mac
npx cap add ios            # Mac only (needs CocoaPods)
```

### Installed plugins, and why each one is here

Three, and the count is deliberately small — every one is a native dependency that
has to survive `cap sync`, Xcode signing and review.

| Plugin | Why |
|---|---|
| `@capacitor-community/admob` | Rewarded video. The only monetisation in the app. |
| `@capacitor/status-bar` | Light glyphs on the navy header (see `capacitor.config.ts`). |
| `@capacitor/app` | **Added 1.0.1.** Native app lifecycle, for away-time crediting. |

`@capacitor/app` exists because **iOS does not reliably deliver `visibilitychange`
to a WKWebView when the app is backgrounded** — only when the page itself is
hidden. Away time was therefore credited on a full swipe-kill but usually not when
the player simply switched apps, which is the far more common action. Players
reported the game "not going offline unless you fully close it". `appStateChange`
reports the native lifecycle directly.

Both listeners stay wired — web `visibilitychange` *and* native `appStateChange`.
They cannot double-credit: `creditOffline` advances `lastSaved` before paying out,
so a second call inside `OFFLINE_MIN_SECONDS` returns null. `tests/offline.test.ts`
pins that.

> **The plugin was necessary but not sufficient — build 8 still failed on device.**
> The event *arrived*; the away window was already gone. `lastSaved` was restamped
> by every save, including the 8-second autosave, and on resume WebKit fires the
> overdue autosave in a race with the lifecycle event. When the autosave won, the
> handler found ~0s elapsed and credited nothing. Separately, when the app was
> inactive but not frozen, the autosave kept stamping "now" over a paused
> simulation and the time was simply lost.
>
> The real fix (1.0.1 build 9) is in `src/ui/hooks/useGameTick.ts`: **only the frame
> loop advances `lastSaved`**, meaning "state is accurate as of this moment", and
> the saves that can run while the loop is paused persist that stamp instead of
> minting a new one. The first frame after any pause also credits the gap itself,
> so crediting no longer depends on any event arriving, or on the order they do.
>
> Verified on the iOS Simulator with stdout bridge tracing (`simctl launch
> --console-pty` — Capacitor's `⚡️` lines go to stdout, not the system log): the
> old build credited one resume and missed the next with identical steps; the fixed
> build credited five of five, across Home-button suspension (frozen JS), app
> switching (unfrozen JS), and an unplanned nine-minute absence.
>
> Lesson worth keeping: a fix to *event delivery* was tested by checking that the
> event was delivered. It should have been tested by checking the away summary on
> a real resume, which is what the player sees.

All three are reached through `nativePlugin()` in `src/platform/native.ts`, by
registered *name* rather than package import, so none of them enter the web bundle.

> ⚠️ **Do not run `npx cap init`.** That command's job is to *create*
> `capacitor.config.ts`, and this repo already has one carrying the parchment
> `backgroundColor`, the `contentInset` and the StatusBar style. Re-initialising
> can overwrite it (and emit a `.json` instead), silently undoing the fix for the
> near-black launch flash. `cap add` reads the existing config and is all you need.

`capacitor.config.ts` is deliberately untyped and imports nothing, so it can sit
in the repo without `@capacitor/cli` being a dependency. Once the packages are
installed you can add the type back if you want:

```ts
import type { CapacitorConfig } from '@capacitor/cli';
```

## 3. Swap the placeholder ids

Everything to change lives in **`src/content/monetization.ts`**:

| Constant | Currently | Change to |
|---|---|---|
| `APP_ID` | `com.watcodes.electriccats` | keep, or your real bundle id (must match `capacitor.config.ts`) |
| `ADS.rewardedIos` / `rewardedAndroid` | ✅ real AdMob units, both platforms | done |
| `ADS.testing` | `true` | **`false`**, in the commit you archive from — not before |
| `ADS.nonPersonalized` | `true` | **leave `true`** — personalized ads would require an ATT prompt (see APP_STORE.md) |
| `PRODUCTS.*` | placeholder skus | **nothing for v1** — ship without IAP; a declared-but-unbuilt purchase path is a 2.1 rejection |

> ⚠️ `ADS.testing` and the unit ids must move together. Serving **real** ads with
> `testing: true`, or **test** ads in production, is the classic way to get an
> AdMob account suspended.

### App ID vs ad unit ID — they are different things

AdMob hands out two shapes of identifier and mixing them up breaks the build in
two different ways:

| | Looks like | Where it goes |
|---|---|---|
| **App ID** | `ca-app-pub-…**~**5611430610` (tilde) | the **native manifest**, below |
| **Ad unit ID** | `ca-app-pub-…**/**1712485313` (slash) | `ADS.rewardedIos` / `rewardedAndroid` |

The real App IDs are recorded in `ADMOB_APP_ID` in `src/content/monetization.ts`.
No TypeScript reads them — the Google SDK loads them from the native manifests,
and **it throws on launch if they are missing**, so this is a crash-on-open bug
rather than a "no ads" bug. Once the native shells exist:

**iOS** — `ios/App/App/Info.plist`:

```xml
<key>GADApplicationIdentifier</key>
<string>ca-app-pub-2102762899981380~5611430610</string>
```

**Android** — `android/app/src/main/AndroidManifest.xml`, inside `<application>`:

```xml
<meta-data
    android:name="com.google.android.gms.ads.APPLICATION_ID"
    android:value="ca-app-pub-2102762899981380~1867892655"/>
```

This is the point where generating the native shells per build stops being
enough — once these are edited, commit `ios/` and `android/`.

## 4. Build and run

```bash
npm run native:android     # build + sync + open Android Studio
npm run native:ios         # build + sync + open Xcode (Mac only)
```

`native:sync` runs `npm run build` first — Capacitor copies whatever is in
`dist/`, so a stale build ships stale code. Re-run it after every change.

## 5. How ads behave

Rewarded only, by design — no interstitials, nothing that interrupts play. The
single placement today is the **×2 away-earnings bonus** in the welcome-back
modal.

The grant rule lives in `shouldGrantReward` (`src/platform/ads.ts`) and is unit
tested:

- watched it → grant
- **ads unavailable** (web/PWA, plugin missing, no fill, offline, or nothing loaded in 20 s) → **grant anyway**
- dismissed it early → withhold

A player on the browser build must never be worse off than one on native. Only a
deliberate early dismissal withholds the bonus, so an ad failure can never block
progression.

## 6. Still to do when the accounts exist

- IAP is scaffolded as ids only. The purchase flow itself is not built — the
  usual choice is RevenueCat (`@revenuecat/purchases-capacitor`), which handles
  receipt validation and restore on both stores.
- **App icon and launch screen.** Both are drawn with the game's own art by
  `scripts/make-icons.mjs`. With `npm run dev -- --port 5199` running:

  ```bash
  npm run icons
  ```

  It writes every copy in use: `assets/`, `public/icon-192|512.png`, and the iOS
  `AppIcon.appiconset` and `Splash.imageset`. The iOS icon is written without an
  alpha channel, because App Store Connect rejects one that has it. The launch
  screen fills with `#16244a`, the same navy as `capacitor.config.ts`. The icon on
  the App Store page changes only when a new version ships.
- ASO: title, subtitle, keywords, screenshots. Take screenshots on a fresh save
  so the **Athens** tier-0 world and the intro are what people see.

## 7. Android (set up 2026-12-23)

`android/` is committed: its own AdMob App ID, portrait lock, adaptive icon and
launch icon (`npm run icons`), and `FeedbackPlugin.java` (vibration, Play rating
prompt), the twin of the Swift one. Game Center has no Android half yet.

```bash
export JAVA_HOME=~/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home
export ANDROID_HOME=~/Library/Android/sdk
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug    # installable test APK
cd android && ./gradlew bundleRelease    # the .aab for Google Play
```

- **Signing.** Play only accepts a signed bundle. Make an upload key once
  (`keytool -genkeypair -keystore ~/electric-cats-upload.jks -alias upload -keyalg RSA
  -keysize 2048 -validity 10000`), then `android/keystore.properties` with `storeFile`,
  `storePassword`, `keyAlias=upload`. Both are gitignored. Back the key up.
- `versionCode` in `android/app/build.gradle` is kept level with the iOS build number.
- **Ad ID and Topics permissions are removed** in the manifest, to match the privacy
  policy. Answer "No" to the advertising ID question in Play Console.
- **No service worker in the apps** (`src/platform/offline.ts`). Android can run one,
  and it kept serving the previous version after an update.
- **Back button:** `src/platform/backButton.ts` closes the top sheet, or leaves the app.
- **Consent:** AdMob has no EEA/UK message for the *Android* app yet. Publish one
  before offering it there.
- Tested on the emulator (`ec34`, Android 14, WebView 113): intro, altar, vibration
  call, back button, away time, and one rewarded test ad paid out. Not on a real phone.
