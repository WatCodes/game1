import { ell, ink, INK, rand, rr, TAU, type C2D } from './world/ink';

/**
 * Effects that happen to the *interface*: sparks off a button, coins flying
 * into the counter, confetti over a panel. One canvas above everything, created
 * on first use, and its loop only runs while something is in the air.
 */
interface Bit {
  kind: 'spark' | 'coin' | 'confetti';
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  max: number;
  size: number;
  color: string;
  spin: number;
  to?: { x: number; y: number; el: Element | null };
  from?: { x: number; y: number };
}

let canvas: HTMLCanvasElement | null = null;
let ctx: C2D | null = null;
let bits: Bit[] = [];
let raf = 0;
let last = 0;

const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function wake() {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'fx-layer';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
  }
  if (raf) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  last = performance.now();
  raf = requestAnimationFrame(frame);
}

/** A quick squash on a DOM element: the counter that just caught a coin. */
export function bump(el: Element | null, by = 1.16) {
  if (!el || still()) return;
  el.animate?.(
    [{ transform: 'scale(1)' }, { transform: `scale(${by})`, offset: 0.3 }, { transform: 'scale(.97)', offset: 0.65 }, { transform: 'scale(1)' }],
    { duration: 260, easing: 'ease-out' },
  );
}

function frame(now: number) {
  const c = ctx!;
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  c.clearRect(0, 0, window.innerWidth, window.innerHeight);
  bits = bits.filter((b) => {
    b.age += dt;
    if (b.age < 0) return true; // still waiting its turn
    const k = b.age / b.max;
    if (k >= 1) {
      if (b.to) bump(b.to.el);
      return false;
    }
    if (b.kind === 'coin' && b.to && b.from) {
      // Thrown out first, then drawn in: a scatter that eases into the target.
      const e = k * k * (3 - 2 * k);
      const px = b.from.x + b.vx * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5);
      const py = b.from.y + b.vy * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5);
      const pull = e * e;
      b.x = px + (b.to.x - px) * pull;
      b.y = py + (b.to.y - py) * pull;
      const s = b.size * (1 - pull * 0.35);
      const turn = Math.abs(Math.cos(b.age * b.spin));
      ell(c, b.x, b.y, Math.max(1.5, s * turn), s);
      ink(c, '#ffce2e', 2.4);
      if (turn > 0.45) {
        ell(c, b.x, b.y, s * turn * 0.55, s * 0.55);
        c.lineWidth = 1.6;
        c.strokeStyle = '#c98a12';
        c.stroke();
      }
      return true;
    }
    b.vy += (b.kind === 'confetti' ? 420 : 640) * dt;
    if (b.kind === 'confetti') b.vx *= 1 - dt * 1.6;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.kind === 'spark') {
      const d = Math.hypot(b.vx, b.vy) || 1;
      const l = 4 + d * 0.03;
      c.lineCap = 'round';
      for (const [w, col] of [[b.size * (1 - k) + 2.5, INK], [b.size * (1 - k) + 0.4, b.color]] as const) {
        c.beginPath();
        c.moveTo(b.x, b.y);
        c.lineTo(b.x - (b.vx / d) * l, b.y - (b.vy / d) * l);
        c.lineWidth = w;
        c.strokeStyle = col;
        c.stroke();
      }
    } else {
      c.save();
      c.globalAlpha = Math.min(1, (1 - k) * 3);
      c.translate(b.x, b.y);
      c.rotate(b.age * b.spin);
      c.scale(1, Math.cos(b.age * b.spin * 1.7));
      rr(c, -b.size / 2, -b.size / 3, b.size, b.size / 1.5, 1);
      c.fillStyle = b.color;
      c.fill();
      c.restore();
    }
    return true;
  });
  raf = bits.length ? requestAnimationFrame(frame) : 0;
  if (!raf) c.clearRect(0, 0, window.innerWidth, window.innerHeight);
}

const add = (b: Partial<Bit> & Pick<Bit, 'kind' | 'x' | 'y'>) => {
  if (bits.length > 240) return;
  bits.push({ vx: 0, vy: 0, age: 0, max: 0.6, size: 4, color: '#ffce2e', spin: rand(5, 11), ...b });
};

export function burst(x: number, y: number, color = '#ffce2e', n = 10, power = 1) {
  if (still()) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.3, 0.3);
    const v = rand(110, 260) * power;
    add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, max: rand(0.28, 0.55), size: rand(3, 5.5), color });
  }
  wake();
}

/** Coins from a point into a header counter. */
export function coins(x: number, y: number, n = 10, target = 'cr') {
  const el = document.querySelector(`[data-counter="${target}"]`);
  if (!el) return;
  if (still()) return bump(el);
  const r = el.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const d = rand(30, 92);
    add({
      kind: 'coin',
      x,
      y,
      from: { x, y },
      vx: Math.cos(a) * d,
      vy: Math.sin(a) * d * 0.8,
      age: -i * 0.028,
      max: rand(0.62, 0.82),
      size: rand(7, 9.5),
      to: { x: r.left + 16, y: r.top + r.height / 2, el },
    });
  }
  wake();
}

const PARTY = ['#ffce2e', '#f0703c', '#5fd6ff', '#6fe39a', '#ff6fae', '#ffffff'];
export function confetti(n = 90) {
  if (still()) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0;
    add({ kind: 'confetti', x: left ? -10 : w + 10, y: h * rand(0.35, 0.6), vx: (left ? 1 : -1) * rand(120, 520), vy: rand(-520, -160), max: rand(1.3, 2.4), size: rand(7, 13), color: PARTY[i % PARTY.length] });
  }
  wake();
}
