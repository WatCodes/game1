// The launch screen, and a candidate app icon, painted by the game's own cat rig
// so they can never drift from what the player sees next. Needs the dev server:
//
//   npm run dev -- --port 5199
//   node scripts/make-splash.mjs
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(process.argv[2] ?? 'http://localhost:5199/');
const art = await page.evaluate(`(async () => {
  const C = await import('/src/ui/world/cat.ts');
  const I = await import('/src/ui/world/ink.ts');
  await document.fonts.load('80px "Bagel Fat One"');
  const make = (n, paint) => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    paint(c.getContext('2d', { alpha: false }), n); // App Store icons may not have alpha
    return c.toDataURL('image/png').split(',')[1];
  };
  const rays = (x, cx, cy, n, len, color) => {
    x.save();
    x.translate(cx, cy);
    x.fillStyle = color;
    for (let i = 0; i < n; i++) {
      x.rotate((Math.PI * 2) / n);
      I.poly(x, [0, 0, -len * 0.115, -len, len * 0.115, -len]);
      x.fill();
    }
    x.restore();
  };
  // A phone shows only the middle 1260px or so of this square.
  const splash = make(2732, (x, n) => {
    x.fillStyle = '#16244a';
    x.fillRect(0, 0, n, n);
    rays(x, n / 2, 1270, 14, 2200, '#1a2a55');
    x.save();
    x.translate(n / 2, 1400);
    x.scale(6.4, 6.4);
    x.save();
    x.translate(0, 9);
    x.rotate(1.02);
    I.boltPath(x, 1.25);
    I.ink(x, '#ffce2e', 3);
    x.restore();
    C.catFront(x, C.WALTER_FUR, { t: 1.2 });
    x.restore();
    x.textAlign = 'center';
    x.lineJoin = 'round';
    x.font = '190px "Bagel Fat One"';
    for (const [t, y] of [['Electric', 1690], ['Cats', 1870]]) {
      x.lineWidth = 44;
      x.strokeStyle = '#0c1530';
      x.strokeText(t, n / 2, y);
      x.fillStyle = '#ffce2e';
      x.fillText(t, n / 2, y);
    }
  });
  const icon = make(1024, (x, n) => {
    const g = x.createLinearGradient(0, 0, 0, n);
    g.addColorStop(0, '#2f7fe0');
    g.addColorStop(1, '#6fd0f5');
    x.fillStyle = g;
    x.fillRect(0, 0, n, n);
    rays(x, n / 2, 560, 14, 1100, 'rgba(255,255,255,.13)');
    x.save();
    x.translate(700, 430);
    x.rotate(0.12);
    x.scale(11, 11);
    I.boltPath(x, 1.1);
    I.ink(x, '#ffce2e', 2.4);
    x.restore();
    x.translate(430, 1130);
    x.scale(13.2, 13.2);
    C.catFront(x, C.WALTER_FUR, { t: 1.2, side: -1 });
  });
  return { splash, icon };
})()`);
await browser.close();

const splash = Buffer.from(art.splash, 'base64');
writeFileSync(new URL('assets/splash.png', root), splash);
for (const scale of [1, 2, 3]) {
  for (const tail of ['', '-dark']) {
    writeFileSync(new URL(`ios/App/App/Assets.xcassets/Splash.imageset/Default@${scale}x~universal~anyany${tail}.png`, root), splash);
  }
}
writeFileSync(new URL('assets/icon-candidate.png', root), Buffer.from(art.icon, 'base64'));
console.log('assets/splash.png, the iOS Splash set, assets/icon-candidate.png');
