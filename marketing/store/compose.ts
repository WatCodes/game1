/**
 * App Store screenshots: the captured screens on their posters.
 *
 *   npx tsx marketing/store/compose.ts [id…]
 *
 * Writes marketing/out/store/6.9/*.png (1320×2868) and 6.3/*.png (1206×2622),
 * upload-ready: opaque, in listing order. The cats on the frames are drawn by
 * the game's own rig, so nothing here is art the player won't meet.
 */
import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const RAW = join(ROOT, 'marketing/out/store/raw');
const OUT = join(ROOT, 'marketing/out/store');
const PORT = 5198;

/** A cat from the rig. x/y is where it sits, in points from the poster's top left. */
interface Sitter { x: number; y: number; s: number; pose?: 'front' | 'loaf'; who?: string; hero?: string; hat?: string; side?: 1 | -1; look?: [number, number] }
interface Shot {
  id: string;
  bg: string;
  ray: string;
  /** *starred* words are yellow. A | breaks the line. */
  caption: string;
  size?: number;
  raw?: string;
  tiles?: string[];
  bleed?: boolean;
  /** Blow a bleed up to this size from this point (percent), to lose the HUD. */
  zoom?: { by: number; x: number; y: number };
  /** The screen starts higher and nobody sits on it. */
  tall?: boolean;
  sitters?: Sitter[];
}

const TOP = 262; // where a framed screen starts, and what the cats sit on
const SHOTS: Shot[] = [
  // Search results show the first three, so they say: what you do, what the game is, why again.
  { id: '01-catapult', bg: '#ff9f5a', ray: '#ff9f5a', caption: 'Catapult cats|to *Olympus*', raw: 'launch-59-fly', bleed: true, zoom: { by: 1.6, x: 24, y: 52 }, sitters: [
    { x: 66, y: 930, s: 1.75, who: 'hydro-dam', look: [0.5, -1] },
    { x: 376, y: 930, s: 1.75, who: 'wind-farm', side: -1, look: [-0.7, -1] },
    { x: 220, y: 968, s: 2.5, look: [-0.1, -1] },
  ] },
  { id: '02-colony', bg: '#36a9e8', ray: '#4cb7f0', caption: 'Put *every cat*|to work', raw: 'power', sitters: [{ x: 92, y: TOP, s: 1.5, who: 'battery-bank' }, { x: 350, y: TOP, s: 1.5, who: 'diesel-genset', side: -1 }] },
  { id: '03-inside', bg: '#6a4fc4', ray: '#765ccc', caption: 'Smash it open.|*Who’s inside?*', raw: 'launch-80-open', sitters: [{ x: 84, y: TOP, s: 1.18, hero: 'pawseidon' }, { x: 220, y: TOP, s: 1.18, hero: 'purrometheus' }, { x: 354, y: TOP, s: 1.12, hero: 'meowdusa', side: -1 }] },
  { id: '04-lightning', bg: '#f0703c', ray: '#f57f4e', caption: 'Steal *lightning*|from Zeus', raw: 'strike-2', tall: true, sitters: [{ x: 214, y: 976, s: 4.1 }] },
  { id: '05-ages', bg: '#16244a', ray: '#1c2d5a', caption: '*Eight ages*|to light up', tiles: ['age0', 'age1', 'age2', 'age3', 'age4', 'age5', 'age6', 'age7'] },
  { id: '06-ascend', bg: '#1f9ea6', ray: '#1f9ea6', caption: 'Ride the *bolt*|to the next age', raw: 'flight-2', bleed: true, sitters: [
    { x: 84, y: 900, s: 1.7, who: 'hydro-dam', look: [0.7, -1] },
    { x: 220, y: 924, s: 1.7, who: 'geothermal-plant', look: [0, -1] },
    { x: 356, y: 900, s: 1.7, who: 'wind-farm', side: -1, look: [-0.7, -1] },
  ] },
  { id: '07-hats', bg: '#ff86b0', ray: '#ff96bb', caption: '*13 hats.*|One Walter.', raw: 'colony', sitters: [{ x: 84, y: TOP, s: 1.22, hat: 'wizard' }, { x: 220, y: TOP, s: 1.22, hat: 'helmet' }, { x: 354, y: TOP, s: 1.22, hat: 'topper' }] },
  { id: '08-away', bg: '#6a4fc4', ray: '#765ccc', caption: 'They work|while *you sleep*', raw: 'offline', sitters: [{ x: 108, y: TOP, s: 1.5, pose: 'loaf', who: 'solar-farm' }, { x: 330, y: TOP, s: 1.5, pose: 'loaf', hat: 'nightcap' }] },
  { id: '09-market', bg: '#2fae74', ray: '#3fba81', caption: 'Store low.|*Sell high.*', raw: 'market', sitters: [{ x: 364, y: TOP, s: 1.35, who: 'wind-farm', hat: 'topper', side: -1 }] },
  { id: '10-gods', bg: '#a67cf0', ray: '#b28cf4', caption: 'Gifts from the *gods*,|kept forever', size: 42, raw: 'pantheon', sitters: [{ x: 92, y: TOP, s: 1.35, hat: 'halo' }, { x: 350, y: TOP, s: 1.35, who: 'fusion-tokamak', hat: 'laurel', side: -1 }] },
];

const png = (n: string) => `data:image/png;base64,${readFileSync(join(RAW, `${n}.png`)).toString('base64')}`;
const caption = (s: Shot) =>
  s.caption.split('|').map((l) => `<div>${l.replace(/\*(.+?)\*/g, '<b>$1</b>')}</div>`).join('');

function html(s: Shot): string {
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    const p = (d: number) => `${220 + Math.cos(a + d) * 1400},${300 + Math.sin(a + d) * 1400}`;
    return `<polygon points="220,300 ${p(-0.13)} ${p(0.13)}" fill="${s.ray}"/>`;
  }).join('');
  const framed = !!s.raw && !s.bleed && !s.tall;
  const body = s.bleed
    ? `<img class="bleed" src="${png(s.raw!)}"${s.zoom ? ` style="transform-origin:${s.zoom.x}% ${s.zoom.y}%;transform:scale(${s.zoom.by})"` : ''}>`
    : s.tiles
      ? `<div class="tiles">${s.tiles.map((t) => `<img src="${png(t)}">`).join('')}</div>`
      : `<div class="screen"><img src="${png(s.raw!)}"></div>`;
  return `<!doctype html><meta charset="utf8"><style>
    *{margin:0;box-sizing:border-box} body{width:440px;height:956px;overflow:hidden;background:${s.bg};position:relative}
    svg.rays,.bleed,canvas{position:absolute;inset:0;width:440px;height:956px}
    .cap{position:absolute;left:0;right:0;top:${framed ? 32 : 58}px;text-align:center;font:400 ${s.size ?? 50}px/1.04 'Bagel Fat One';color:#fff6e6;
      -webkit-text-stroke:11px #1a1230;paint-order:stroke fill;stroke-linejoin:round;filter:drop-shadow(0 4px 0 #1a1230)}
    .cap b{font-weight:400;color:#ffce2e}
    .screen{position:absolute;left:${framed ? 47 : 40}px;top:${framed ? TOP : 196}px;width:${framed ? 346 : 360}px;height:780px;border:5px solid #1a1230;border-radius:34px;overflow:hidden;background:#16244a;box-shadow:0 7px 0 #1a1230}
    .screen img{width:100%;display:block}
    .tiles{position:absolute;left:16px;right:16px;top:196px;display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .tiles img{width:100%;height:174px;object-fit:cover;object-position:top;object-view-box:inset(0 2% 5% 2%);border:4px solid #1a1230;border-radius:20px;display:block;box-shadow:0 5px 0 #0c1530}
  </style><body><svg class="rays" viewBox="0 0 440 956">${s.bleed ? '' : rays}</svg>${body}<canvas width="1320" height="2868"></canvas><div class="cap">${caption(s)}</div>
  <script type="module">
    import '/node_modules/@fontsource/bagel-fat-one/latin-400.css';
    import { catFront, catLoaf, CALM, WALTER_FUR } from '/src/ui/world/cat.ts';
    import { furFor } from '/src/ui/world/roster.ts';
    import { heroFur } from '/src/ui/world/heroes.ts';
    const c = document.querySelector('canvas').getContext('2d');
    for (const k of ${JSON.stringify(s.sitters ?? [])}) {
      const fur = { ...(k.hero ? heroFur(k.hero) : k.who ? furFor(k.who, 0) : WALTER_FUR), ...(k.hat ? { hat: k.hat } : {}) };
      c.setTransform(3 * k.s, 0, 0, 3 * k.s, 3 * k.x, 3 * k.y);
      if (k.pose === 'loaf') catLoaf(c, fur, 1, { ...CALM, blink: 1 });
      else catFront(c, fur, { t: 1, side: k.side ?? 1, face: { ...CALM, lookX: k.look?.[0] ?? 0, lookY: k.look?.[1] ?? 0 } });
    }
    await document.fonts.load("50px 'Bagel Fat One'");
    await Promise.all([...document.images].map((i) => i.decode()));
    document.body.dataset.ready = '1';
  </script>`;
}

for (const d of ['6.9', '6.3']) mkdirSync(join(OUT, d), { recursive: true });
const only = process.argv.slice(2);
const shots = only.length ? SHOTS.filter((s) => only.some((o) => s.id.startsWith(o))) : SHOTS;
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
const browser = await chromium.launch();
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  const context = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 });
  await Promise.all(shots.map(async (s) => {
    const page = await context.newPage();
    page.on('pageerror', (e) => console.error(s.id, e.message));
    await page.route('**/__poster', (r) => r.fulfill({ contentType: 'text/html', body: html(s) }));
    await page.goto(`http://localhost:${PORT}/__poster`);
    await page.waitForSelector('body[data-ready]', { timeout: 30_000 });
    const big = join(OUT, '6.9', `${s.id}.png`);
    await page.screenshot({ path: big });
    const small = join(OUT, '6.3', `${s.id}.png`);
    if (process.platform === 'darwin') execFileSync('sips', ['-z', '2622', '1206', big, '--out', small], { stdio: 'ignore' });
    else execFileSync('convert', [big, '-resize', '1206x2622!', small]);
    console.log('ok', s.id);
  }));
} finally {
  await browser.close();
  process.kill(-server.pid!);
}
