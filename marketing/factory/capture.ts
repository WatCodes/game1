/**
 * Record real gameplay for the video factory (docs/MARKETING_FACTORY.md).
 *
 *   npx tsx marketing/factory/capture.ts <scene> <out.webm>
 *   npx tsx marketing/factory/capture.ts list
 *
 * Every frame comes from the actual game: the built web app (`dist/`), served
 * locally, driven by Playwright with a save built from the real engine. Ads
 * must show the game as it is — invented footage is what gets ads pulled and
 * "fake ad" one-star reviews.
 *
 * Output is 1080×1920: a 432×768 phone viewport at 2.5× device pixels, so text
 * stays sharp. No audio — Playwright can't record WebAudio; the editor adds sound.
 */
import { chromium, type Page } from 'playwright';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, renameSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInitialState } from '../../src/engine/state';
import { hydrate, serialize, validateSave } from '../../src/store/save';
import { ACHIEVEMENTS } from '../../src/content/achievements';
import { QUESTS } from '../../src/content/quests';
import { transmissionCap } from '../../src/engine/grid';
import { generationPerSec } from '../../src/engine/economy';
import type { SaveData } from '../../src/store/save';
import { buildSources } from '../../src/content/sources';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 4179;
const VIEW = { width: 432, height: 768 };
const SCALE = 2.5;

/** A save for `tier`, with `owned` of each of the first `kinds` generators. */
export function saveFor(tier: number, opts: { owned?: number; kinds?: number; credits?: number; kp?: number; complete?: boolean; gridHeadroom?: number } = {}): SaveData {
  const s = createInitialState(Date.now());
  const save = serialize(s);
  save.tier = tier;
  save.kp = opts.kp ?? (tier === 0 ? 0 : Math.round(9 * Math.pow(4.6, tier)));
  save.credits = opts.credits ?? 1e6 * Math.pow(2500, tier);
  save.owned = {};
  for (const src of buildSources(tier).slice(0, opts.kinds ?? 3)) save.owned[src.id] = opts.owned ?? 12;
  save.runPower = 1e9 * Math.pow(3600, tier);
  save.stats = { ...save.stats, lifetimePower: save.runPower, ascensions: tier };
  delete save.megaTotalCost;
  save.committed = 0;
  if (opts.complete) {
    save.stagesAuthorized = 99;
    save.committed = Number.MAX_SAFE_INTEGER; // clamped to the project's cost on load
  }
  // Look like a healthy mid-game, not a broken one: research that tier's nodes,
  // every record and quest already earned (no pile of pop-ups on load), and
  // enough Transmission that the "grid full" warning isn't on screen.
  save.achievements = ACHIEVEMENTS.map((a) => a.id);
  save.quests = QUESTS.map((q) => q.id);
  const s2 = hydrate(validateSave(JSON.parse(JSON.stringify(save))));
  // Never automation: managers would auto-buy on load and wreck the shot.
  for (const n of Object.values(s2.research)) if (n.tier <= tier && n.effect.kind !== 'unlockAutomation') n.purchased = true;
  while (transmissionCap(s2) < generationPerSec(s2) * (opts.gridHeadroom ?? 1.05) && s2.grid.vLevel < 200) {
    s2.grid.vLevel += 1;
    s2.grid.aLevel += 1;
    s2.grid.rLevel += 1;
  }
  return { ...serialize(s2), committed: save.committed, stagesAuthorized: save.stagesAuthorized, megaTotalCost: undefined };
}

interface Scene {
  desc: string;
  seconds: number; // rough length of the clip
  save: () => SaveData;
  play: (page: Page) => Promise<void>;
}

const wait = (page: Page, ms: number) => page.waitForTimeout(ms);
const openSources = async (page: Page) => {
  await page.getByRole('button', { name: /POWER SOURCES/ }).click();
  await wait(page, 600);
};

export const SCENES: Record<string, Scene> = {
  'buy-spree': {
    desc: 'Rapid buying: prices climb, numbers float up, the climbing purchase pitch',
    seconds: 8,
    save: () => saveFor(0, { owned: 3, kinds: 2, credits: 2e5, gridHeadroom: 30 }),
    play: async (page) => {
      await openSources(page);
      // The cheapest generator you can still afford, re-picked each tap.
      const buy = () => page.locator('button:not([disabled])[aria-label^="Buy 1 for"]').first();
      for (let i = 0; i < 18; i++) {
        await buy().click();
        await wait(page, 280);
      }
      await page.locator('button:not([disabled])[aria-label^="Buy 10 for"]').first().click().catch(() => undefined);
      await wait(page, 1500);
    },
  },
  altar: {
    desc: 'Tapping the altar: the lightning flash and the Credit burst',
    seconds: 7,
    save: () => saveFor(1, { owned: 25 }),
    play: async (page) => {
      for (let i = 0; i < 3; i++) {
        const altar = page.getByRole('button', { name: 'Channel the lightning' });
        await altar.waitFor({ timeout: 120_000 });
        await wait(page, 700);
        await altar.click();
        await wait(page, 1600);
        await page.evaluate(() => undefined);
      }
    },
  },
  walter: {
    desc: 'Booping Walter, the real tuxedo cat, in the courtyard',
    seconds: 6,
    save: () => saveFor(0, { owned: 8 }),
    play: async (page) => {
      const walter = page.getByRole('button', { name: /Walter the cat/ });
      await wait(page, 1200);
      for (let i = 0; i < 4; i++) {
        await walter.click();
        await wait(page, 900);
      }
      await wait(page, 800);
    },
  },
  ascend: {
    desc: 'Finishing a Wonder and ascending: the era cinematic',
    seconds: 9,
    save: () => saveFor(2, { owned: 40, complete: true }),
    play: async (page) => {
      await page.getByRole('button', { name: /ASCEND/ }).last().click();
      await wait(page, 900);
      await page.getByRole('button', { name: /Ascend for \+/ }).click();
      await wait(page, 600);
      await page.getByRole('button', { name: /Yes, ascend/ }).click();
      await wait(page, 6500);
    },
  },
  eras: {
    desc: 'Montage: the courtyard through all eight ages, Athens to the Aether',
    seconds: 16,
    save: () => saveFor(0, { owned: 20 }),
    play: async (page) => {
      // Each era is a fresh load of that tier's save; the recording runs across them.
      for (let tier = 0; tier <= 7; tier++) {
        // Queued in sessionStorage and applied by the init script on the next
        // load: writing localStorage directly would lose to the game's own
        // save-on-unload.
        await page.evaluate((json) => sessionStorage.setItem('ec-next', json), JSON.stringify(saveFor(tier, { owned: 20 })));
        await page.reload();
        await wait(page, 1800);
      }
    },
  },
  pantheon: {
    desc: 'The Pantheon: spending Kardashev Points on gifts from the gods',
    seconds: 7,
    save: () => saveFor(4, { owned: 20, kp: 5000 }),
    play: async (page) => {
      await page.getByRole('button', { name: /ASCEND/ }).last().click();
      await wait(page, 800);
      await page.getByRole('heading', { name: 'The Pantheon' }).scrollIntoViewIfNeeded();
      await wait(page, 900);
      for (const name of [/^40 KP|^\d+ KP/]) {
        const btns = page.getByRole('button', { name });
        for (let i = 0; i < 3; i++) {
          await btns.nth(i).click().catch(() => undefined);
          await wait(page, 900);
        }
      }
      await wait(page, 1200);
    },
  },
};

async function startServer(): Promise<ChildProcess> {
  const proc = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://localhost:${PORT}/`);
      if (r.ok) return proc;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  proc.kill();
  throw new Error('vite preview did not start — run `npm run build` first');
}

export async function capture(sceneId: string, out: string): Promise<void> {
  const scene = SCENES[sceneId];
  if (!scene) throw new Error(`Unknown scene "${sceneId}". Try: ${Object.keys(SCENES).join(', ')}`);
  const server = await startServer();
  const videoDir = mkdtempSync(join(tmpdir(), 'ec-capture-'));
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: VIEW,
      deviceScaleFactor: SCALE,
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'no-preference',
      recordVideo: { dir: videoDir, size: { width: VIEW.width * SCALE, height: VIEW.height * SCALE } },
    });
    const save = JSON.stringify(scene.save());
    await context.addInitScript((json) => {
      // The scene's save on first load; a queued one (eras montage) after that.
      const next = sessionStorage.getItem('ec-next');
      if (next) {
        sessionStorage.removeItem('ec-next');
        localStorage.setItem('kardashev:v1', next);
      } else if (!sessionStorage.getItem('ec-seeded')) {
        sessionStorage.setItem('ec-seeded', '1');
        localStorage.setItem('kardashev:v1', json);
      }
      localStorage.setItem('kardashev:ui:intro', 'seen');
      localStorage.setItem('kardashev:ui:moments', JSON.stringify(['credits', 'altar', 'research', 'kp']));
      localStorage.setItem('kardashev:ui:ad-consent', 'personalized');
      localStorage.setItem('kardashev:ui:gc-sent', '1');
    }, save);
    const page = await context.newPage();
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForTimeout(1500);
    // A fresh save can open on the away summary; close it so the scene starts clean.
    await page.getByRole('button', { name: /COLLECT/ }).click({ timeout: 1500 }).catch(() => undefined);
    await page.waitForTimeout(400);
    await scene.play(page);
    // The last frame as a still — a thumbnail, and a quick check of the take.
    await page.screenshot({ path: resolve(out).replace(/\.webm$/, '') + '.png' });
    await context.close();
    const [file] = readdirSync(videoDir);
    renameSync(join(videoDir, file), resolve(out));
  } finally {
    await browser.close();
    server.kill();
    rmSync(videoDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [sceneId, out] = process.argv.slice(2);
  if (!sceneId || sceneId === 'list') {
    for (const [id, s] of Object.entries(SCENES)) console.log(`${id.padEnd(10)} ~${s.seconds}s  ${s.desc}`);
  } else {
    capture(sceneId, out ?? `${sceneId}.webm`).then(
      () => console.log(`wrote ${out ?? `${sceneId}.webm`}`),
      (e) => {
        console.error(e instanceof Error ? e.message : e);
        process.exit(1);
      },
    );
  }
}
