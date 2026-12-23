import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort, formatTime } from '../../engine/format';
import { DEFAULT_CONFIG as BASE_CONFIG, reconcile, settle, step, type SimEdge, type SimNode } from '../graph/simulation';
import { getTier } from '../../content/tiers';
import { atEvent, fx } from '../feedback';
import { FURS, type Fur } from '../world/cat';
import { hash } from '../world/ink';
import { Keeper } from './Keeper';

const SCHOLAR: Fur = { ...FURS[4], white: '#e9e2ff', hat: 'mortar' };

/** The night the graph hangs in: stars, and an astrolabe slowly turning. */
function LabSky() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(circle at 50% 42%, #2b3f86, #17234c 72%)' }} aria-hidden>
      <svg className="spin-slow absolute left-1/2 top-[44%] -ml-[330px] -mt-[330px]" style={{ animationDuration: '160s' }} width="660" height="660" viewBox="-330 -330 660 660" fill="none" stroke="#4a66b8" strokeWidth="2" opacity="0.45">
        {[110, 190, 270, 322].map((r) => (
          <circle key={r} r={r} />
        ))}
        <ellipse rx="270" ry="150" transform="rotate(24)" />
        <ellipse rx="190" ry="80" transform="rotate(-38)" />
        {Array.from({ length: 48 }, (_, i) => (
          <path key={i} d={`M0-${i % 4 ? 312 : 298}V-322`} transform={`rotate(${i * 7.5})`} />
        ))}
      </svg>
      {Array.from({ length: 34 }, (_, i) => (
        <span
          key={i}
          className="twinkle absolute rounded-full bg-white"
          style={{ left: `${hash(i) * 100}%`, top: `${hash(i + 50) * 100}%`, width: 1.5 + hash(i + 9) * 2.5, height: 1.5 + hash(i + 9) * 2.5, animationDelay: `${-hash(i + 5) * 3}s` }}
        />
      ))}
    </div>
  );
}

/** The simulation's own tuning, opened out for badges with names on them. */
const DEFAULT_CONFIG = { ...BASE_CONFIG, repulsion: 5200, springLength: 112, centerPull: 0.0042, jitter: 0.03 };

/** What a node does, at a glance. Drawn about 0,0 in a 24-unit box. */
const GLYPH: Record<string, string> = {
  power: 'M2.500-10-7 1.500h5L-4 10 7.500-2.500H2L5-10z',
  source: 'M-2-8h4v6h6v4H2v6h-4V2h-6v-4h6z',
  research: 'M-3-9h6v5L8 5c1 2 0 4-2 4H-6c-2 0-3-2-2-4l5-9z',
  save: 'M0 9C-9 3-9-3-6-6c2-2 5-1 6 1 1-2 4-3 6-1 3 3 3 9-6 15z',
  time: 'M0-9A9 9 0 1 1 0 9 9 9 0 1 1 0-9zM-1.500-6v7l5 3 1.500-2.500-3.500-2V-6z',
  auto: 'M-9 3c0-5 4-8 9-8s9 3 9 8v3H-9zM-7-4v-6l5 4zM7-4v-6L2-6z',
  build: 'M-9-3 0-10 9-3v2H-9zM-8 1h4v6h-4zM-2 1h4v6h-4zM4 1h4v6H4zM-9 7.500H9V10H-9z',
};

const GLYPH_FOR: Record<string, string> = {
  unlockSource: 'source',
  multRpRate: 'research',
  reduceUpkeep: 'save',
  reduceDemand: 'save',
  increaseOfflineCap: 'time',
  unlockAutomation: 'auto',
  reduceMegaprojectCost: 'build',
  reduceDecommission: 'build',
};

interface Viewport {
  tx: number;
  ty: number;
  scale: number;
}

// Default a touch zoomed-in: at scale 1 the whole 800-unit viewBox shrinks to
// ~380px on a phone, leaving node dots ~8px across. 1.3 renders them big enough
// to aim a thumb at; pinch/wheel/center still reach the full tree.
const DEFAULT_VIEWPORT: Viewport = { tx: 0, ty: 0, scale: 1.3 };
const MIN_SCALE = 0.4;
const MAX_SCALE = 2.2;
const DRAG_THRESHOLD = 6; // pixels of pointer movement before we treat as pan/drag

interface PointerState {
  id: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  target: 'node' | 'canvas';
  nodeId?: string;
  moved: boolean;
}

/**
 * The Lab: a live force-directed research graph. Nodes are colored by state,
 * edges follow prereqs. Physics runs continuously (per the design brief, not
 * a settle-once) with brownian jitter to keep the web alive; positions live
 * in a ref so the RAF loop doesn't storm React with re-renders.
 */
export function ResearchGraph() {
  const research = useGame((s) => s.display.research);
  const rp = useGame((s) => s.display.rp);
  const rpRate = useGame((s) => s.display.rpRate);
  const buyResearchNode = useGame((s) => s.actions.buyResearchNode);

  const svgRef = useRef<SVGSVGElement>(null);
  const worldGroupRef = useRef<SVGGElement>(null);
  // One `<g transform>` wraps halo + node circle, so a single attr write
  // moves both — cheaper than tracking two elements and keeps them locked.
  const nodeGroupRefs = useRef<Map<string, SVGGElement>>(new Map());
  const edgeElRefs = useRef<Map<string, SVGLineElement>>(new Map());
  const simRef = useRef<SimNode[]>([]);
  // The edge set lives in a ref so the RAF loop can read the latest without
  // being torn down on every store publish (~12 Hz). A stable RAF loop
  // matters: without this, `useEffect([edges])` re-creates the loop faster
  // than the accumulator can build up 16 ms of frame time.
  const edgesRef = useRef<SimEdge[]>([]);
  const rafRef = useRef<number | null>(null);
  // A late-game tree is four times the size of the first; start further out.
  const home = { ...DEFAULT_VIEWPORT, scale: research.length > 45 ? 0.8 : research.length > 20 ? 1 : DEFAULT_VIEWPORT.scale };
  const viewportRef = useRef<Viewport>(home);
  const pointersRef = useRef<Map<number, PointerState>>(new Map());
  const pinchStateRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);

  // Selection & UI state that DOES need React re-renders
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [affordableOnly, setAffordableOnly] = useState(false);

  const nodesById = useMemo(() => {
    const map = new Map(research.map((r) => [r.id, r]));
    return map;
  }, [research]);

  const selected = selectedId ? nodesById.get(selectedId) ?? null : null;

  // ---- sim node/edge derivation ---------------------------------------------
  // Signal that changes only when the set of visible research nodes changes
  // (ascension unlocks new tiers). Keeps stable positions across purchase toggles.
  const idsKey = useMemo(() => research.map((r) => r.id).sort().join('|'), [research]);

  const edges: SimEdge[] = useMemo(() => {
    const ids = new Set(research.map((r) => r.id));
    const out: SimEdge[] = [];
    for (const r of research) {
      for (const p of r.prereqs) {
        if (ids.has(p)) out.push({ from: p, to: r.id });
      }
    }
    return out;
  }, [research]);

  // Keep the ref up-to-date with the latest edge set; the RAF loop reads it.
  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);

  // Rebuild sim state when the node set changes; preserve positions of
  // existing nodes and warm-start any new ones near their tier's centroid.
  useEffect(() => {
    const seed = research.map((r) => ({ id: r.id, tier: r.tier }));
    simRef.current = reconcile(simRef.current, seed);
    // If motion is disabled, deterministically settle so the graph shows
    // finished state on mount instead of an in-motion frame.
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      settle(simRef.current, edgesRef.current, DEFAULT_CONFIG);
      writeDomFromSim();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  // ---- RAF loop -------------------------------------------------------------
  // Reads simRef and edgesRef; no closure deps, so the RAF loop can mount once
  // and keep running across store publishes.
  const writeDomFromSim = useCallback(() => {
    const byId = new Map<string, SimNode>();
    for (const n of simRef.current) {
      byId.set(n.id, n);
      const g = nodeGroupRefs.current.get(n.id);
      if (g) g.setAttribute('transform', `translate(${n.x.toFixed(2)}, ${n.y.toFixed(2)})`);
    }
    for (const e of edgesRef.current) {
      const line = edgeElRefs.current.get(`${e.from}->${e.to}`);
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      if (!line || !a || !b) continue;
      line.setAttribute('x1', a.x.toFixed(2));
      line.setAttribute('y1', a.y.toFixed(2));
      line.setAttribute('x2', b.x.toFixed(2));
      line.setAttribute('y2', b.y.toFixed(2));
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      writeDomFromSim();
      return; // no loop — layout is settled once and static
    }
    let last = performance.now();
    let accum = 0;
    const STEP_MS = 1000 / 60; // fixed-timestep 60 Hz sim
    const frame = (now: number) => {
      accum += now - last;
      last = now;
      // Clamp on tab-away so we don't run 1000 catch-up steps.
      if (accum > 250) accum = 250;
      while (accum >= STEP_MS) {
        step(simRef.current, edgesRef.current, DEFAULT_CONFIG);
        accum -= STEP_MS;
      }
      writeDomFromSim();
      rafRef.current = requestAnimationFrame(frame);
    };
    rafRef.current = requestAnimationFrame(frame);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [writeDomFromSim]);

  // ---- pan / zoom / drag ----------------------------------------------------
  const applyViewport = useCallback(() => {
    const g = worldGroupRef.current;
    if (!g) return;
    const { tx, ty, scale } = viewportRef.current;
    g.setAttribute('transform', `translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${scale.toFixed(3)})`);
  }, []);

  useEffect(() => applyViewport(), [applyViewport]);

  /** Screen → SVG viewBox coords (independent of worldGroup transform). */
  const clientToViewBox = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const inv = pt.matrixTransform(ctm.inverse());
    return { x: inv.x, y: inv.y };
  }, []);

  /** Screen → world (through worldGroup's transform). Used for node drag. */
  const clientToWorld = useCallback((clientX: number, clientY: number) => {
    const g = worldGroupRef.current;
    const svg = svgRef.current;
    if (!g || !svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = g.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const inv = pt.matrixTransform(ctm.inverse());
    return { x: inv.x, y: inv.y };
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* stale/synthetic pointerId — capture is an optimization, not a requirement */
    }
    const target = e.target as Element;
    const nodeEl = target.closest?.('[data-node-id]') as SVGCircleElement | null;
    const nodeId = nodeEl?.getAttribute('data-node-id') ?? undefined;
    pointersRef.current.set(e.pointerId, {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      target: nodeId ? 'node' : 'canvas',
      nodeId,
      moved: false,
    });
    // Second pointer down → start pinch tracking.
    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      pinchStateRef.current = {
        dist: Math.hypot(dx, dy),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
      };
    }
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const p = pointersRef.current.get(e.pointerId);
      if (!p) return;
      const prevClientX = p.x;
      const prevClientY = p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      const totalDx = e.clientX - p.startX;
      const totalDy = e.clientY - p.startY;
      if (!p.moved && Math.hypot(totalDx, totalDy) > DRAG_THRESHOLD) p.moved = true;

      // Two-finger pinch → zoom + pan around midpoint.
      if (pointersRef.current.size === 2 && pinchStateRef.current) {
        const [a, b] = [...pointersRef.current.values()];
        const newDist = Math.hypot(b.x - a.x, b.y - a.y);
        const newMidClient = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const oldMidVb = clientToViewBox(pinchStateRef.current.midX, pinchStateRef.current.midY);
        const scaleFactor = newDist / pinchStateRef.current.dist;
        const v = viewportRef.current;
        const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, v.scale * scaleFactor));
        const actualFactor = nextScale / v.scale;
        // Keep the pinch midpoint anchored in viewBox space, then also
        // translate by however much the midpoint itself moved on screen.
        v.tx = oldMidVb.x - (oldMidVb.x - v.tx) * actualFactor;
        v.ty = oldMidVb.y - (oldMidVb.y - v.ty) * actualFactor;
        v.scale = nextScale;
        applyViewport();
        // Now account for the midpoint's screen translation.
        const newMidVb = clientToViewBox(newMidClient.x, newMidClient.y);
        const shiftedOldMidVb = clientToViewBox(pinchStateRef.current.midX, pinchStateRef.current.midY);
        v.tx += newMidVb.x - shiftedOldMidVb.x;
        v.ty += newMidVb.y - shiftedOldMidVb.y;
        pinchStateRef.current = { dist: newDist, midX: newMidClient.x, midY: newMidClient.y };
        applyViewport();
        return;
      }

      if (!p.moved) return;

      if (p.target === 'node' && p.nodeId) {
        // Drag a node: pin it, follow the pointer in world coords.
        const node = simRef.current.find((n) => n.id === p.nodeId);
        if (node) {
          node.pinned = true;
          const { x, y } = clientToWorld(e.clientX, e.clientY);
          node.x = x;
          node.y = y;
          node.vx = 0;
          node.vy = 0;
          writeDomFromSim();
        }
      } else {
        // Pan the canvas: convert the pixel delta to viewBox units by
        // subtracting two client-to-viewBox conversions. This is CTM-safe
        // regardless of preserveAspectRatio and container size.
        const prev = clientToViewBox(prevClientX, prevClientY);
        const curr = clientToViewBox(e.clientX, e.clientY);
        viewportRef.current.tx += curr.x - prev.x;
        viewportRef.current.ty += curr.y - prev.y;
        applyViewport();
      }
    },
    [applyViewport, clientToViewBox, clientToWorld, writeDomFromSim],
  );

  const openedAt = useRef(0);
  const onPointerUp = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    const p = pointersRef.current.get(e.pointerId);
    if (!p) return;
    pointersRef.current.delete(e.pointerId);
    pinchStateRef.current = null;
    if (!p.moved) {
      // Tap.
      setSelectedId(p.target === 'node' ? p.nodeId ?? null : null);
      openedAt.current = performance.now();
    } else if (p.target === 'node' && p.nodeId) {
      // Un-pin so physics reclaims the node.
      const node = simRef.current.find((n) => n.id === p.nodeId);
      if (node) node.pinned = false;
    }
  }, []);

  const onWheel = useCallback(
    (e: React.WheelEvent<SVGSVGElement>) => {
      e.preventDefault();
      const v = viewportRef.current;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, v.scale * factor));
      const actualFactor = nextScale / v.scale;
      // Keep the cursor's viewBox position fixed under the pointer.
      const cursor = clientToViewBox(e.clientX, e.clientY);
      v.tx = cursor.x - (cursor.x - v.tx) * actualFactor;
      v.ty = cursor.y - (cursor.y - v.ty) * actualFactor;
      v.scale = nextScale;
      applyViewport();
    },
    [applyViewport, clientToViewBox],
  );

  // ---- controls -------------------------------------------------------------
  const affordableCount = research.filter((r) => r.available && r.affordable).length;
  const projectCriticalCount = research.filter((r) => r.projectCritical).length;

  // The one question the Lab gets asked: what can I have, and if nothing, when?
  const soonest = research.filter((r) => r.available && !r.purchased).sort((a, b) => a.cost - b.cost)[0];
  const wait = soonest && rpRate > 0 ? (soonest.cost - rp) / rpRate : 0;
  // Rounded up to coarse steps, so the bubble isn't a ticking clock.
  const coarse = wait > 90 ? Math.ceil(wait / 60) * 60 : Math.ceil(wait / 10) * 10;
  const advice =
    affordableCount > 0
      ? `${affordableCount === 1 ? 'One is' : `${affordableCount} are`} ready. Tap the yellow ${affordableCount === 1 ? 'one' : 'ones'}.`
      : soonest
        ? `${soonest.name} next. About ${formatTime(coarse)}.`
        : 'That’s everything this age can teach us.';

  const resetView = () => {
    viewportRef.current = { ...home };
    applyViewport();
  };

  // ---- render ---------------------------------------------------------------
  return (
    <div className="relative flex h-full flex-col">
      {/* Filter row */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--ink)] px-3 py-2 text-[13px]">
        <span className="font-mono text-ink-dim">
          RP <span className="text-current">{formatShort(Math.floor(rp))}</span>
        </span>
        <span className="text-ink-dim">·</span>
        <span className="font-mono text-ink-dim">
          {research.filter((r) => r.purchased).length}/{research.length} done
        </span>
        {projectCriticalCount > 0 && (
          <>
            <span className="text-ink-dim">·</span>
            <span className="font-mono text-ascend">{projectCriticalCount} blocks the build</span>
          </>
        )}
        <span className="flex-1" />
        <button
          className={`btn px-2.5 pt-1 text-[13px] ${affordableOnly ? 'btn-gold' : ''}`}
          onClick={() => setAffordableOnly((v) => !v)}
          aria-pressed={affordableOnly}
          title="Dim nodes you can't afford right now"
        >
          Ready ({affordableCount})
        </button>
        <button
          className="btn flex h-[30px] w-[34px] items-center justify-center"
          onClick={resetView}
          title="Recenter and reset zoom"
          aria-label="Center the graph"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <path d="M9 1.500v3M9 13.500v3M1.500 9h3M13.500 9h3" />
            <circle cx="9" cy="9" r="3.200" />
          </svg>
        </button>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <LabSky />
        <svg
          ref={svgRef}
          // viewBox centers (0, 0) in the middle. The browser scales to fit
          // the container; zoom becomes a scale on the world <g> below.
          viewBox="-400 -400 800 800"
          preserveAspectRatio="xMidYMid meet"
          className="relative block h-full w-full touch-none select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          role="application"
          aria-label="Research graph. Drag to move, tap a node for details"
        >
          <g ref={worldGroupRef}>
            {/* Edges first so nodes sit on top */}
            {edges.map((e) => {
              const from = nodesById.get(e.from);
              const to = nodesById.get(e.to);
              const active = !!from?.purchased && !!to; // "live" line
              return (
                <line
                  key={`${e.from}->${e.to}`}
                  ref={(el) => {
                    if (el) edgeElRefs.current.set(`${e.from}->${e.to}`, el);
                    else edgeElRefs.current.delete(`${e.from}->${e.to}`);
                  }}
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={0}
                  stroke={to?.purchased ? '#3f9b70' : active ? 'var(--amber)' : 'var(--grid-line)'}
                  strokeWidth={active ? 7 : 5}
                  strokeLinecap="round"
                  strokeDasharray={active && !to?.purchased ? '2 13' : undefined}
                  className={active && !to?.purchased ? 'edge-live' : undefined}
                  strokeOpacity={affordableOnly && !to?.affordable ? 0.15 : 0.7}
                />
              );
            })}
            {/* Nodes: one group per node, moved by transform so halo+circle
                stay atomically locked to the same position. */}
            {research.map((r) => {
              const dim = affordableOnly && !(r.available && r.affordable) && !r.purchased;
              const isSelected = r.id === selectedId;
              // Violet outranks the affordability colours: it answers "what
              // unblocks my build?"
              const ready = r.available && r.affordable && !r.purchased;
              const fill = r.purchased ? 'var(--ok)' : ready ? 'var(--amber)' : r.projectCritical ? 'var(--violet)' : r.available ? 'var(--cyan)' : '#3a4f8c';
              const radius = r.purchased ? 24 : r.available ? 34 : 25;
              const words = r.name.split(' ');
              const cut = Math.ceil(words.length / 2);
              const lines = r.name.length > 13 && words.length > 1 ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [r.name];
              return (
                <g
                  key={r.id}
                  ref={(el) => {
                    if (el) nodeGroupRefs.current.set(r.id, el);
                    else nodeGroupRefs.current.delete(r.id);
                  }}
                >
                  {/* Oversized transparent hit target — the visible dot is small
                      after the viewBox down-scale, so tapping it exactly is hard.
                      pointerEvents:all makes the whole disc tappable. */}
                  <circle
                    data-node-id={r.id}
                    cx={0}
                    cy={0}
                    r={46}
                    fill="transparent"
                    style={{ pointerEvents: 'all', cursor: 'pointer', touchAction: 'none' }}
                  />
                  {r.projectCritical && (
                    <circle
                      cx={0}
                      cy={0}
                      r={radius + 10}
                      fill="none"
                      stroke="var(--violet)"
                      strokeOpacity={0.75}
                      strokeWidth={4}
                      strokeDasharray="9 7"
                      style={{ pointerEvents: 'none' }}
                    />
                  )}
                  {isSelected && (
                    <circle cx={0} cy={0} r={radius + 9} fill="none" stroke="var(--cyan)" strokeWidth={5} style={{ pointerEvents: 'none' }} />
                  )}
                  <g opacity={dim ? 0.3 : 1} style={{ pointerEvents: 'none' }}>
                    <g className={ready ? 'node-ready' : undefined}>
                      <circle cy={4} r={radius} fill="var(--ink)" />
                      <circle r={radius} fill={fill} stroke="var(--ink)" strokeWidth={5} />
                      <path d={GLYPH[GLYPH_FOR[r.kind] ?? 'power']} transform={`scale(${radius / 17})`} fill={r.purchased || r.available ? 'var(--ink)' : '#8ea3da'} />
                    </g>
                    {(r.available || isSelected) && !r.purchased && (
                      <text textAnchor="middle" y={radius + 26} className="node-label">
                        {lines.map((l, i) => (
                          <tspan key={l} x={0} dy={i ? 21 : 0}>
                            {l}
                          </tspan>
                        ))}
                      </text>
                    )}
                  </g>
                </g>
              );
            })}
          </g>
        </svg>

        {!selected && (
          <div className="pointer-events-none absolute bottom-0 left-1 right-10">
            <Keeper fur={SCHOLAR}>{advice}</Keeper>
          </div>
        )}

        {/* Detail card */}
        {selected && (
          <div key={selected.id} className="pointer-events-none absolute inset-x-0 bottom-0 p-3">
            <div className="badge-in card pointer-events-auto p-3.5">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-[19px] leading-tight">
                  {selected.purchased && '✓ '}
                  {selected.name}
                </span>
                <span className="shrink-0 text-[12px] font-extrabold text-ink-dim">{getTier(selected.tier).era}</span>
              </div>
              <p className="mt-1 text-[14px] leading-snug text-ink-dim">{selected.desc}</p>
              {selected.projectCritical && (
                <p className="mt-1 text-[13px] text-ascend">A Wonder stage is locked behind this.</p>
              )}
              {selected.purchased ? (
                <p className="mt-1.5 text-[13px] text-ok">Complete.</p>
              ) : selected.missingPrereqs.length > 0 ? (
                <p className="mt-1.5 text-[13px] text-ink-dim">
                  Requires: {selected.missingPrereqs.join(', ')}
                </p>
              ) : (
                <button
                  className="btn btn-gold mt-2.5 w-full pt-2.5 pb-3 font-display text-[17px]"
                  disabled={!selected.affordable}
                  onClick={(e) => {
                    // The card can open right under the finger that opened it, and
                    // that same tap's click would then land here and spend the RP.
                    if (performance.now() - openedAt.current < 350) return;
                    if (buyResearchNode(selected.id)) fx.research(atEvent(e));
                    else fx.deny();
                  }}
                >
                  Research for {formatShort(selected.cost)} RP
                </button>
              )}
              <button
                className="btn mt-2 w-full pt-1.5 text-[13px]"
                onClick={() => setSelectedId(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
