/**
 * App icon ideas, painted by the game's own cat rig like the real one
 * (scripts/make-icons.mjs). Nothing here ships until one is chosen.
 *
 *   npx tsx marketing/store/icons.ts
 *
 * Writes marketing/out/store/icons/*.png at 1024.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'marketing/out/store/icons');
const PORT = 5199;
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
const browser = await chromium.launch();
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  const page = await browser.newPage();
  await page.goto(`http://localhost:${PORT}/`);
  const art = (await page.evaluate(`(async () => {
    const C = await import('/src/ui/world/cat.ts');
    const I = await import('/src/ui/world/ink.ts');
    const H = await import('/src/ui/world/heroes.ts');
    const N = 1024;
    const make = (bg, ray, cx, cy, paint) => {
      const c = document.createElement('canvas');
      c.width = c.height = N;
      const x = c.getContext('2d', { alpha: false });
      x.fillStyle = bg;
      x.fillRect(0, 0, N, N);
      x.save();
      x.translate(cx, cy);
      x.fillStyle = ray;
      for (let i = 0; i < 14; i++) {
        x.rotate((Math.PI * 2) / 14);
        I.poly(x, [0, 0, -170, -1500, 170, -1500]);
        x.fill();
      }
      x.restore();
      paint(x);
      return c.toDataURL('image/png').split(',')[1];
    };
    const bolt = (x, px, py, s, rot) => {
      x.save();
      x.translate(px, py);
      x.rotate(rot);
      x.scale(s, s);
      I.boltPath(x, 1);
      I.ink(x, '#fff6e6', 2.6);
      x.restore();
    };
    const cat = (x, fur, px, py, s, face, extra = {}) => {
      x.save();
      x.translate(px, py);
      x.scale(s, s);
      C.catFront(x, fur, { t: 1.2, face: { ...C.CALM, ...face }, ...extra });
      x.restore();
    };
    return {
      // Face only, wide-eyed, on the one colour the genre's blue icons don't use.
      zapped: make('#ffce2e', '#ffdb62', 512, 560, (x) => {
        bolt(x, 165, 165, 6, 0.5);
        bolt(x, 870, 165, 6, 0.1);
        cat(x, C.WALTER_FUR, 512, 1290, 15.4, { shock: 1 });
      }),
      flame: make('#5b3fc0', '#6d50d2', 512, 560, (x) => {
        cat(x, H.heroFur('purrometheus'), 512, 1165, 11.6, { lookY: 0.15 });
      }),
      closeup: make('#2f9df0', '#48adf6', 512, 560, (x) => {
        x.save();
        x.translate(800, 330);
        x.rotate(0.2);
        x.scale(12, 12);
        I.boltPath(x, 1);
        I.ink(x, '#ffce2e', 2.6);
        x.restore();
        cat(x, C.WALTER_FUR, 450, 1400, 17.2, { lookX: 0.8, lookY: -0.6 });
      }),
    };
  })()`)) as Record<string, string>;
  for (const [name, b64] of Object.entries(art)) writeFileSync(join(OUT, `${name}.png`), Buffer.from(b64, 'base64'));
  console.log('ok', Object.keys(art).join(' '));
} finally {
  await browser.close();
  process.kill(-server.pid!);
}
