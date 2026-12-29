import { ADS, TEST_AD_UNITS } from '../content/monetization';
import { isNative, nativePlugin, platformName } from './native';
import { storageRead, storageWrite } from './storage';
import { PREVIEW } from './preview';

/**
 * `VITE_TEST_ADS=1` builds a copy that only ever asks for Google's test ads, for
 * trying on your own phone: watching live ads on your own account can get it
 * suspended. It can only turn test ads on, never off.
 */
export const TEST_ADS = ADS.testing || import.meta.env.VITE_TEST_ADS === '1';

export type RewardResult = 'rewarded' | 'dismissed' | 'unavailable';

/**
 * Product rule, kept pure so it can be tested and argued about separately from
 * the SDK: we never punish a player for something outside their control.
 *
 * - `rewarded`   → they watched it. Grant.
 * - `unavailable`→ web build, no plugin, no fill, network down. Grant anyway;
 *                  a player on the PWA must not be worse off than a native one.
 * - `dismissed`  → they actively closed the ad early. Only this withholds.
 */
export function shouldGrantReward(result: RewardResult): boolean {
  return result !== 'dismissed';
}

/** True when a real rewarded ad can plausibly be shown (drives UI wording). */
export function adsAvailable(): boolean {
  return isNative() || PREVIEW;
}

/**
 * Method names here must match the native plugin's `@objc func`s exactly —
 * `registerPlugin` proxies by name, so a typo fails at runtime, not at build.
 * Verified against the plugin's iOS sources, which register `identifier =
 * "AdMob"` and expose initialize / prepareRewardVideoAd / showRewardVideoAd.
 */
export interface AdMobPlugin {
  initialize(opts?: unknown): Promise<void>;
  prepareRewardVideoAd(opts: unknown): Promise<unknown>;
  showRewardVideoAd(): Promise<{ type?: string; amount?: number } | undefined>;
  addListener(event: string, cb: (data: unknown) => void): Promise<{ remove: () => Promise<void> }>;
  requestConsentInfo(opts?: unknown): Promise<ConsentInfo>;
  showConsentForm(): Promise<ConsentInfo>;
  showPrivacyOptionsForm(): Promise<void>;
}

/** What Google's consent SDK (UMP) reports, as the plugin passes it through. */
export interface ConsentInfo {
  status: 'NOT_REQUIRED' | 'OBTAINED' | 'REQUIRED' | 'UNKNOWN';
  isConsentFormAvailable?: boolean;
  canRequestAds: boolean;
  privacyOptionsRequirementStatus?: 'NOT_REQUIRED' | 'REQUIRED' | 'UNKNOWN';
}

/** Google's consent check hasn't answered in this long: use the fallback. */
export const CONSENT_TIMEOUT_MS = 8_000;
/** Everything before an ad appears, retries included. */
export const AD_LOAD_TIMEOUT_MS = 20_000;

/**
 * Reject if `work` hasn't settled in `ms`. Calls into the SDK can simply never
 * answer, and one unanswered call used to lock the away summary (both buttons
 * wait for the ad) and every other ad button until the app was killed.
 */
function within<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} timed out`)), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/**
 * Ad consent, through Google's User Messaging Platform. Codex audit #03.
 *
 * Google's EU user consent policy requires a certified consent message before
 * ads are requested from players in the EEA, the UK and Switzerland — and
 * non-personalized ads don't exempt the app, because they still use device
 * storage for frequency capping and measurement. The EU storefronts are open,
 * so this is live, not theoretical.
 *
 * UMP decides by region, so players elsewhere see nothing. The message itself
 * is configured in AdMob (Privacy & messaging → European regulations); without
 * it UMP has no form to show, `canRequestAds` stays false in those regions, and
 * the game simply doesn't request ads there — the bonus is granted anyway
 * (`unavailable`), so nobody is held back by a missing consent screen.
 */
let consent: ConsentInfo | null = null;
let consentPromise: Promise<ConsentInfo | null> | null = null;

const CONSENT_KEY = 'kardashev:ui:ad-consent';

/**
 * Time zones of the EEA, the UK and Switzerland, plus the Atlantic islands
 * that belong to them. Only consulted when Google's consent check itself
 * fails, as a conservative guess at whether a player is in a region that
 * needs consent — see `fallbackConsent`.
 */
const REGULATED_ATLANTIC = ['Atlantic/Reykjavik', 'Atlantic/Canary', 'Atlantic/Madeira', 'Atlantic/Azores', 'Atlantic/Faroe'];

export function inRegulatedTimeZone(tz: string): boolean {
  return tz.startsWith('Europe/') || REGULATED_ATLANTIC.includes(tz);
}

/**
 * What to do when UMP can't answer (offline, or an AdMob account without a
 * published consent message — which fails the request for EVERY region, and
 * would otherwise switch ads off worldwide).
 *
 * First choice: the last answer UMP gave on this device. Without one, ads are
 * allowed only outside the EEA/UK/CH time zones. A wrong guess costs, at
 * worst, an EU ad not shown or a non-EU ad shown — never consent assumed for
 * someone in a regulated region by time zone.
 */
export function fallbackConsent(lastKnown: boolean | null, tz: string): ConsentInfo {
  const canRequestAds = lastKnown ?? !inRegulatedTimeZone(tz);
  return { status: 'UNKNOWN', canRequestAds };
}

function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    return '';
  }
}

function lastKnownConsent(): boolean | null {
  const v = storageRead(CONSENT_KEY);
  return v === '1' ? true : v === '0' ? false : null;
}

/** Whether the "Privacy choices" button should be offered (UMP says so). */
export function privacyChoicesAvailable(): boolean {
  return consent?.privacyOptionsRequirementStatus === 'REQUIRED';
}

/**
 * Refresh consent and, when `askIfNeeded`, show Google's form if this player
 * must be asked. Resolves with the latest info, or null when it couldn't be
 * read (offline, no plugin) — in which case no ad is requested.
 */
export function gatherAdConsent(askIfNeeded: boolean): Promise<ConsentInfo | null> {
  const adMob = nativePlugin<AdMobPlugin>('AdMob');
  if (!adMob) return Promise.resolve(null);
  const run = async (): Promise<ConsentInfo | null> => {
    try {
      let info = await within(adMob.requestConsentInfo({ tagForUnderAgeOfConsent: false }), CONSENT_TIMEOUT_MS, 'consent check');
      if (askIfNeeded && info.status === 'REQUIRED' && info.isConsentFormAvailable) {
        info = { ...info, ...(await adMob.showConsentForm()) };
      }
      consent = info;
      storageWrite(CONSENT_KEY, info.canRequestAds ? '1' : '0');
      if (info.canRequestAds) startSdk(adMob);
      return info;
    } catch (err) {
      note('consent check failed; using fallback', err);
      if (consent) return consent;
      const info = fallbackConsent(lastKnownConsent(), deviceTimeZone());
      if (info.canRequestAds) startSdk(adMob);
      return info;
    }
  };
  // Chain rather than overlap: the form must never be requested twice at once.
  consentPromise = (consentPromise ?? Promise.resolve(null)).then(run, run);
  return consentPromise;
}

/** Re-open Google's privacy options so a player can change their answer. */
export async function openPrivacyChoices(): Promise<boolean> {
  const adMob = nativePlugin<AdMobPlugin>('AdMob');
  if (!adMob) return false;
  try {
    await adMob.showPrivacyOptionsForm();
    await gatherAdConsent(false); // pick up the new answer
    return true;
  } catch {
    return false;
  }
}

/** Event names from the plugin's RewardAdPluginEvents.swift. */
const EVT = {
  showed: 'onRewardedVideoAdShowed',
  failedToShow: 'onRewardedVideoAdFailedToShow',
  dismissed: 'onRewardedVideoAdDismissed',
  rewarded: 'onRewardedVideoAdReward',
} as const;

/** No "showed" event this long after asking: the ad never appeared. */
export const AD_SHOW_TIMEOUT_MS = 15_000;
/** Once an ad is on screen, a callback lost for this long releases the player. */
export const AD_WATCH_TIMEOUT_MS = 180_000;

/**
 * Present a loaded rewarded ad and resolve with what happened — exactly once,
 * whatever the plugin does. Codex audit #01.
 *
 * The plugin's `showRewardVideoAd` resolves ONLY when a reward is earned. An
 * early close or a failure to present just emits an event and leaves that
 * promise pending forever, and awaiting it directly is what froze the away
 * summary with both buttons disabled. So every outcome is read from the events,
 * subscribed BEFORE presenting, and two timers bound the wait:
 *
 * - earned (the promise or the event) → `rewarded`, settled immediately
 * - closed with nothing earned        → `dismissed` (the only no-grant path)
 * - failed to present, or never shown → `unavailable` (grants, per the rule above)
 * - shown, then silence for 3 minutes → `unavailable`: a lost callback is not
 *   the player's fault, so it doesn't cost them the bonus
 *
 * Listeners are removed on settle, so a late duplicate can't grant twice.
 */
export function presentRewardedAd(
  adMob: Pick<AdMobPlugin, 'showRewardVideoAd' | 'addListener'>,
): Promise<RewardResult> {
  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const handles: { remove: () => Promise<void> }[] = [];
    const settle = (result: RewardResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      for (const h of handles) void h.remove().catch(() => {});
      resolve(result);
    };
    const arm = (ms: number, result: RewardResult) => {
      clearTimeout(timer);
      timer = setTimeout(() => settle(result), ms);
    };
    const listen = (event: string, cb: () => void) =>
      adMob
        .addListener(event, cb)
        .then((h) => (settled ? void h.remove().catch(() => {}) : void handles.push(h)))
        .catch(() => {});

    void Promise.all([
      listen(EVT.rewarded, () => settle('rewarded')),
      listen(EVT.dismissed, () => settle('dismissed')),
      listen(EVT.failedToShow, () => settle('unavailable')),
      listen(EVT.showed, () => arm(AD_WATCH_TIMEOUT_MS, 'unavailable')),
    ]).then(() => {
      if (settled) return;
      arm(AD_SHOW_TIMEOUT_MS, 'unavailable');
      adMob
        .showRewardVideoAd()
        .then((reward) => settle(reward ? 'rewarded' : 'dismissed'))
        .catch(() => settle('unavailable'));
    });
  });
}

let initPromise: Promise<void> | null = null;

/**
 * Start the ad SDK as early as possible, and exactly once.
 *
 * The native `initialize` calls `MobileAds.shared.start(completionHandler: nil)`
 * and resolves immediately — it does not wait for the SDK to actually come up.
 * Initialising lazily at the first ad therefore fired a load microseconds after
 * start, which a simulator is fast enough to survive and a real device on a cold
 * network is not: the load rejected with "Loading failed", our catch turned that
 * into `unavailable`, and the player silently got their reward with no ad.
 *
 * Called at app launch, the SDK has the entire session to warm up before the
 * away summary can even appear (it needs two minutes of absence).
 */
export function initAds(): void {
  // Consent first: Google asks that the SDK start only once consent allows ads.
  // This launch-time check never shows the form (that waits for the intro to
  // finish — see App); a returning player who already answered starts at once.
  void gatherAdConsent(false);
}

function startSdk(adMob: AdMobPlugin): void {
  if (initPromise) return;
  initPromise = adMob.initialize().catch(() => {
    // Let the next ad attempt try again rather than latching a failure.
    initPromise = null;
  });
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Load an ad, retrying a transient failure.
 *
 * "Loading failed" covers both "no fill" and "SDK not ready yet", and the two
 * are indistinguishable from here. A couple of short retries costs nothing on
 * the happy path and rescues the case where the player opened the summary
 * before the SDK finished starting.
 */
async function prepareWithRetry(adMob: AdMobPlugin, opts: unknown, wanted: () => boolean): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3 && wanted(); attempt++) {
    try {
      await adMob.prepareRewardVideoAd(opts);
      return;
    } catch (err) {
      lastError = err;
      if (!wanted()) break;
      note(`load attempt ${attempt + 1}/3 failed`, err);
      if (attempt < 2) await delay(800 * (attempt + 1));
    }
  }
  throw lastError;
}

/**
 * Refuse to serve a Google *sample* unit as live inventory.
 *
 * Shipping a test unit with `testing: false` sends test traffic to the real ad
 * network, which is a policy violation that can suspend an AdMob account. The
 * Android id is still a placeholder, so this is a live hazard rather than a
 * hypothetical one — and the cost of the guard is nil, because `unavailable`
 * already grants the player their reward (see `shouldGrantReward`).
 */
function misconfigured(adId: string): boolean {
  return !TEST_ADS && TEST_AD_UNITS.includes(adId);
}

/**
 * Breadcrumb of the last ad attempt, for the bug report.
 *
 * Ads failed on device three times while working on every simulator, and each
 * fix was reasoned from the plugin's Swift rather than from an actual error —
 * because the design that makes this feature safe also makes it silent. Every
 * failure resolves to `unavailable`, which still grants the reward, so nothing
 * reaches the player and nothing reaches a log we can read.
 *
 * This records what actually happened, in memory only, and BugReport appends it
 * so a stuck player (or Wyatt) can mail the real reason out. No PII, no network
 * call, and nothing is transmitted unless someone hits send.
 */
let lastAdDiagnostic = 'no ad attempted yet';

export function adDiagnostic(): string {
  return lastAdDiagnostic;
}

function note(stage: string, detail?: unknown): void {
  const at = new Date().toISOString().slice(11, 19);
  const because = detail instanceof Error ? detail.message : detail ? String(detail) : '';
  lastAdDiagnostic = `${at} ${stage}${because ? ` — ${because}` : ''}`;
}

/**
 * Show a rewarded ad. Never throws and never blocks progression — every
 * failure path resolves to `unavailable`, which still grants the bonus.
 */
export async function showRewardedAd(): Promise<RewardResult> {
  if (PREVIEW && !isNative()) return 'rewarded'; // no video to play, but the rest behaves as if one had
  // "AdMob" is the identifier the native plugin registers itself under, not an
  // npm package name — see nativePlugin().
  const adMob = nativePlugin<AdMobPlugin>('AdMob');
  if (!adMob) {
    note(`no bridge (native=${isNative()}, platform=${platformName()})`);
    return 'unavailable';
  }

  let wanted = true; // false once we've stopped waiting: no more retries
  /** True when an ad is loaded and may be shown. */
  const load = async (): Promise<boolean> => {
    // Never request an ad without consent where it's required. Normally already
    // settled from launch; awaited here so a first ad still works if not.
    const info = await (consentPromise ?? gatherAdConsent(false));
    if (!wanted) return false;
    if (!info?.canRequestAds) {
      note(`no ad: consent ${info ? info.status : 'unknown'}`);
      return false; // grants anyway — consent is never a paywall
    }
    startSdk(adMob);
    await initPromise;
    if (!wanted) return false;
    note('initialized');

    const adId = platformName() === 'ios' ? ADS.rewardedIos : ADS.rewardedAndroid;
    if (misconfigured(adId)) {
      note('refused: sample unit with testing=false');
      return false; // fail safe, still rewards
    }
    const opts = {
      adId,
      isTesting: TEST_ADS,
      // No advertising identifier, no ATT prompt — see ADS.nonPersonalized.
      npa: ADS.nonPersonalized,
    };
    await prepareWithRetry(adMob, opts, () => wanted);
    return true;
  };

  try {
    if (!(await within(load(), AD_LOAD_TIMEOUT_MS, 'loading'))) return 'unavailable';
    note('loaded, showing');

    const result = await presentRewardedAd(adMob);
    note(result);
    return result;
  } catch (err) {
    note('FAILED', err);
    return 'unavailable';
  } finally {
    wanted = false;
  }
}
