/**
 * The raw game screens behind the App Store screenshots.
 *
 *   npm run build && npx tsx marketing/store/capture.ts [name…]
 *
 * Real screens from the production build, driven by saves the engine made, same
 * as the video factory. `compose.ts` puts them on their posters. The game's
 * clock is faked so a lightning strike can be stopped on the right frame.
 */
import { chromium, type Browser, type Page } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { saveFor } from '../factory/capture';
import { buildSources } from '../../src/content/sources';
import { effectiveCost } from '../../src/engine/megaproject';
import { hydrate, validateSave, type SaveData } from '../../src/store/save';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'marketing/out/store/raw');
const PORT = 4182;
/** The phone the poster shows, less its status bar. */
const VIEW = { width: 402, height: 830 };

/** A lived-in save: uneven generators, a Wonder part built, nothing maxed. */
function lived(tier: number, counts: number[], wonder = 0, extra: Partial<SaveData> = {}): SaveData {
  const save = saveFor(tier, { owned: 60, kinds: 8, gridHeadroom: 40, ...(tier === 0 ? { credits: 48_200 } : {}) });
  save.owned = Object.fromEntries(buildSources(tier).slice(0, counts.length).map((s, i) => [s.id, counts[i]]));
  if (tier === 0) {
    save.runPower = 4e6;
    save.stats = { ...save.stats, lifetimePower: 4e6 };
  }
  save.stagesAuthorized = 5;
  save.dispatch = { ...save.dispatch, charge: 1 };
  const s = hydrate(validateSave(JSON.parse(JSON.stringify({ ...save, committed: 0 }))));
  save.committed = effectiveCost(s) * wonder;
  // Those stages are long paid for: don't dismantle generators again on load.
  save.decommissionedStages = Math.floor(wonder * 5 + 1e-9);
  return { ...save, hat: null, ...extra };
}

interface Raw {
  save: () => SaveData;
  view?: { width: number; height: number };
  play?: (page: Page, name: string) => Promise<void>;
}

const run = (p: Page, ms: number) => p.clock.runFor(ms);
const snap = (p: Page, name: string) => p.screenshot({ path: join(OUT, `${name}.png`) });
const open = (label: string) => async (p: Page) => {
  await p.getByRole('button', { name: label, exact: true }).click();
  await run(p, 1200);
  await p.waitForTimeout(900); // the sheet's own CSS runs on real time
};

/** A city that has met the Catapult: a few managers hired, launches in hand. */
const crewed = (): SaveData => ({
  ...lived(1, [44, 31, 22, 9], 0.7),
  crew: { posts: { 0: 'purrcules', 1: 'meowdusa' }, roster: { pawtroclus: 2, sockrates: 1, purrcules: 1, meowdusa: 1 }, launches: 3, refill: 0, launched: 9, pity: 2, wakes: 40, surgeIn: 60 },
});

/**
 * Plays one whole launch through the real taps, saving frames along the way.
 * Only the dice are fixed (`roll`, `pick`), so the shot can be taken again.
 */
const launch = (roll: number, pick: number) => async (p: Page, name: string) => {
  await p.getByRole('button', { name: /Managers and the Catapult/ }).click();
  await run(p, 900);
  await p.waitForTimeout(400);
  await p.getByRole('button', { name: /^Launch!/ }).click();
  await run(p, 700);
  await p.waitForTimeout(500);
  const tap = () => p.evaluate(() => document.querySelector('[data-phase]')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  let n = 0;
  const frame = (tag: string) => snap(p, `${name}-${String(n++).padStart(2, '0')}-${tag}`);
  for (let check = 0; check < 3; check++) {
    for (let i = 0; i < 1200; i++) {
      // How far the needle is from the middle of the yellow band, in degrees.
      const off = await p.evaluate(() => {
        const dial = document.querySelector('[data-phase="wind"] svg.dial-in');
        const needle = dial?.querySelector('g')?.getAttribute('transform');
        const band = dial?.querySelector('path[stroke="#ffce2e"]')?.getAttribute('d')?.match(/-?[\d.]+/g)?.map(Number);
        if (!needle || !band) return 999;
        const [a, b] = [band.slice(0, 2), band.slice(-2)].map(([x, y]) => (Math.atan2(x - 150, 146 - y) * 180) / Math.PI);
        return Math.abs(Number(needle.match(/-?[\d.]+/)![0]) - (a + b) / 2);
      });
      if (off < 5) break;
      await run(p, 16);
    }
    await frame(`aim${check}`);
    if (check === 0) {
      await p.evaluate(([r, k]) => {
        const dice = [r, k];
        Math.random = new Proxy(Math.random, { apply: (real) => dice.shift() ?? real() });
      }, [roll, pick]);
    }
    await tap();
    for (let i = 0; i < 4; i++) {
      await run(p, 90);
      await frame(`hit${check}`);
    }
  }
  let ringing = 0;
  for (let i = 0; i < 400; i++) {
    const [phase, tapNow] = await p.evaluate(() => [document.querySelector('[data-phase]')?.getAttribute('data-phase'), !!document.querySelector('.tap-now:not(.tap-mash)')] as const);
    if (phase === 'open' || phase === 'card') break;
    ringing = tapNow ? ringing + 1 : 0;
    if (ringing === 15) await tap(); // the ring shows for 0.95 s before impact
    await run(p, 64);
    if (i % 4 === 0 || (ringing > 12 && ringing < 20)) await frame(`fly`);
  }
  await run(p, 500);
  for (let i = 0; i < 12; i++) {
    if ((await p.evaluate(() => document.querySelector('[data-phase]')?.getAttribute('data-phase'))) !== 'open') break;
    await tap();
    await run(p, 160);
    await frame('open');
  }
  for (let i = 0; i < 10; i++) {
    await run(p, 400);
    await p.waitForTimeout(400);
    await frame('card');
  }
};

const SCENES: Record<string, Raw> = {
  launch: { save: crewed, view: { width: 440, height: 956 }, play: launch(0.99999, 0.9) },
  crew: {
    save: crewed,
    play: async (p) => {
      await p.getByRole('button', { name: /Managers and the Catapult/ }).click();
      await run(p, 1200);
      await p.waitForTimeout(900);
    },
  },
  strike: {
    save: () => lived(0, [52, 34, 26, 12], 0.62),
    play: async (p, name) => {
      // The poster's big Walter sits over this line and would leave its ends showing.
      await p.addStyleTag({ content: '.line-in { visibility: hidden }' });
      await p.getByRole('button', { name: 'Channel the lightning' }).click();
      for (const [i, ms] of [60, 70, 70, 80, 90].entries()) {
        await run(p, ms);
        await snap(p, `${name}-${i}`);
      }
    },
  },
  power: { save: () => lived(0, [48, 27, 14, 6], 0.4), play: open('POWER SOURCES') },
  flight: {
    save: () => ({ ...lived(1, [60, 40, 30, 12], 1), stagesAuthorized: 99 }),
    view: { width: 440, height: 956 },
    play: async (p, name) => {
      await open('ASCEND')(p);
      await p.getByRole('button', { name: /Ascend for \+/ }).click();
      await run(p, 400);
      await p.getByRole('button', { name: /Yes, ascend/ }).click();
      await run(p, 1000);
      for (let i = 0; i < 12; i++) {
        await run(p, 200);
        await snap(p, `${name}-${i}`);
      }
    },
  },
  colony: { view: { width: 440, height: 908 }, save: () => lived(3, [60, 40, 18], 0.5, { hat: 'crown' }), play: open('Meet the colony') },
  offline: { save: () => ({ ...lived(1, [44, 31, 22, 9], 0.7), rp: 240, lastSaved: Date.now() - 8 * 3600e3 }) },
  market: {
    save: () => {
      const s = lived(1, [44, 31, 22, 9], 0.7);
      // One dip and one climb, the shape the index really drifts through.
      const history = Array.from({ length: 48 }, (_, i) => 1.02 - 0.34 * Math.sin(i / 8.2) + 0.03 * Math.sin(i * 1.9) + (i > 34 ? (i - 34) * 0.012 : 0));
      return { ...s, market: { saturation: 0, index: history[47], indexHistory: history, sampleIn: 3 }, reserve: { stored: 9.4e9, avgPrice: 0.7 } };
    },
    play: open('MARKET'),
  },
  pantheon: {
    save: () => lived(4, [60, 40, 18], 0.5, { kp: 5400, pantheon: { hermes: 3, hypnos: 2, plutus: 2, athena: 1, atlas: 1 } } as Partial<SaveData>),
    play: async (p) => {
      await open('ASCEND')(p);
      await p.getByRole('heading', { name: 'The Pantheon' }).evaluate((h) => {
        h.scrollIntoView({ block: 'start' });
        for (let el = h.parentElement; el; el = el.parentElement) if (el.scrollTop > 0) el.scrollTop -= 22;
      });
      await run(p, 400);
      await p.waitForTimeout(500);
    },
  },
};
for (let t = 0; t < 8; t++) {
  SCENES[`age${t}`] = { view: { width: 402, height: 960 }, save: () => lived(t, t < 2 ? [64, 52, 51, 26] : [64, 52, 51], 1, { stagesAuthorized: 99, dispatch: { charge: 0.7, peakLeft: 0, nextPeakIn: 200 } } as Partial<SaveData>) };
}

async function shoot(browser: Browser, name: string, scene: Raw): Promise<void> {
  const context = await browser.newContext({ viewport: scene.view ?? VIEW, deviceScaleFactor: name.startsWith('age') ? 2 : 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript((json) => {
    localStorage.setItem('kardashev:v1', json);
    localStorage.setItem('kardashev:ui:intro', 'seen');
    localStorage.setItem('kardashev:ui:whats-new', '1.0.7');
    localStorage.setItem('kardashev:ui:moments', JSON.stringify(['credits', 'altar', 'research', 'kp']));
    localStorage.setItem('kardashev:ui:ad-consent', 'personalized');
    localStorage.setItem('kardashev:ui:gc-sent', '1');
  }, JSON.stringify(scene.save()));
  await context.addInitScript('globalThis.__name = (f) => f'); // tsx tags functions with this
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error(name, e.message));
  await page.clock.install();
  await page.goto(`http://localhost:${PORT}/`);
  await page.clock.pauseAt(Date.now() + 1000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 12, bottom: 0 } });
  await run(page, 600);
  await page.clock.fastForward(6000); // past the load toasts
  await run(page, 1500);
  await page.waitForTimeout(400);
  // At tile size the Managers button is only clutter.
  if (name.startsWith('age')) await page.addStyleTag({ content: '[data-tutorial="crew"] { visibility: hidden }' });
  if (scene.play) await scene.play(page, name);
  if (name.startsWith('age')) {
    // Just the courtyard, from under the HUD: these become tiles.
    const hud = (await page.locator('[data-hud]').boundingBox())!;
    await page.screenshot({ path: join(OUT, `${name}.png`), clip: { x: 0, y: hud.y + hud.height, width: 402, height: 362 } });
  } else if (!['strike', 'flight', 'launch'].includes(name)) await snap(page, name);
  await context.close();
  console.log('ok', name);
}

mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
const browser = await chromium.launch();
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  const queue = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SCENES);
  await Promise.all([0, 1, 2].map(async () => {
    for (let n = queue.shift(); n; n = queue.shift()) await shoot(browser, n, SCENES[n]).catch((e) => console.error('FAILED', n, String(e.message).split('\n').slice(0, 3).join(' ')));
  }));
} finally {
  await browser.close();
  process.kill(-server.pid!);
}
