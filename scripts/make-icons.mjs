// The app icon and the launch screen, painted by the game's own cat rig so they
// can never drift from what the player sees next. Needs the dev server:
//
//   npm run dev -- --port 5199
//   npm run icons
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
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
    paint(c.getContext('2d', { alpha: false }), n);
    return c;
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
  const icon = (size) => make(size, (x) => {
    const n = 1024;
    x.scale(size / n, size / n);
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
  // Android's adaptive icon: two layers of 108dp, of which the launcher cuts out
  // whatever shape it likes from the middle 72 and promises only the middle 66.
  const layer = (paint) => {
    const c = document.createElement('canvas');
    c.width = c.height = 432;
    const x = c.getContext('2d');
    x.scale(432 / 108, 432 / 108);
    paint(x);
    return c;
  };
  const back = layer((x) => {
    const g = x.createLinearGradient(0, 18, 0, 90);
    g.addColorStop(0, '#2f7fe0');
    g.addColorStop(1, '#6fd0f5');
    x.fillStyle = g;
    x.fillRect(0, 0, 108, 108);
    rays(x, 54, 57, 14, 90, 'rgba(255,255,255,.13)');
  });
  const front = layer((x) => {
    x.save();
    x.translate(68, 48);
    x.rotate(0.12);
    x.scale(0.68, 0.68);
    I.boltPath(x, 1.1);
    I.ink(x, '#ffce2e', 2.4);
    x.restore();
    x.translate(50, 88);
    x.scale(0.82, 0.82);
    C.catFront(x, C.WALTER_FUR, { t: 1.2, side: -1 });
  });
  const at = (src, n, round) => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const x = c.getContext('2d');
    if (round) {
      x.arc(n / 2, n / 2, n / 2, 0, Math.PI * 2);
      x.clip();
    }
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, n, n);
    return c;
  };
  const png = (c) => c.toDataURL('image/png').split(',')[1];
  // The big icon leaves as raw pixels: see rgbPng.
  const raw = icon(1024).getContext('2d').getImageData(0, 0, 1024, 1024).data;
  let bytes = '';
  for (let i = 0; i < raw.length; i += 32768) bytes += String.fromCharCode(...raw.subarray(i, i + 32768));
  const big = icon(1024);
  const android = [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]].map(([name, k]) => ({
    name,
    ic_launcher: png(at(big, 48 * k)),
    ic_launcher_round: png(at(big, 48 * k, true)),
    ic_launcher_foreground: png(at(front, 108 * k)),
    ic_launcher_background: png(at(back, 108 * k)),
  }));
  return { android, splash: png(splash), icon1024: btoa(bytes), icon512: png(icon(512)), icon192: png(icon(192)) };
})()`);
await browser.close();

/**
 * A PNG with no alpha channel. App Store Connect rejects an icon that has one,
 * even fully opaque, and a browser canvas always writes one.
 */
function rgbPng(rgba, size) {
  const rows = Buffer.alloc(size * (size * 3 + 1)); // each row leads with a 0: no filter
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) rgba.copy(rows, y * (size * 3 + 1) + 1 + x * 3, (y * size + x) * 4, (y * size + x) * 4 + 3);
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const save = (path, data) => {
  writeFileSync(new URL(path, root), data);
  console.log(`${path} (${data.length} bytes)`);
};
const xcassets = 'ios/App/App/Assets.xcassets';

const icon = rgbPng(Buffer.from(art.icon1024, 'base64'), 1024);
save('assets/icon.png', icon);
save(`${xcassets}/AppIcon.appiconset/AppIcon-512@2x.png`, icon);
save('public/icon-512.png', Buffer.from(art.icon512, 'base64'));
save('public/icon-192.png', Buffer.from(art.icon192, 'base64'));

const splash = Buffer.from(art.splash, 'base64');
save('assets/splash.png', splash);
for (const scale of [1, 2, 3]) {
  for (const tail of ['', '-dark']) save(`${xcassets}/Splash.imageset/Default@${scale}x~universal~anyany${tail}.png`, splash);
}

for (const { name, ...files } of art.android) {
  for (const [file, data] of Object.entries(files)) save(`android/app/src/main/res/mipmap-${name}/${file}.png`, Buffer.from(data, 'base64'));
}
