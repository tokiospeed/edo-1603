/* ------------------------------------------------------------------
   EDO 1603 — the world renderer
-------------------------------------------------------------------*/

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BuildingView } from '../world/architecture';
import { RampartEdgeView, TerrainView, rampartEdges } from '../world/terrain';
import { TreeView } from '../world/nature';
import {
  CanalWorks,
  CastleWorks,
  NihonbashiBridge,
  TemplePrecinct,
  TeaPavilion,
  WaysideShrine,
} from '../world/landmarks';
import {
  BUILDINGS,
  CASTLE_INNER,
  TREES,
  WALK_PATHS,
  BOAT_PATHS,
  CART_PATHS,
  LANDMARKS,
  LANDMARK_HIT_RADIUS,
  makePopulation,
} from '../world/layout';
import type { LightMode, Season } from '../world/types';
import { Camera } from '../systems/camera';
import { LifeSystem } from '../systems/life';
import { ZOOM } from '../world/palette';

export interface WorldProps {
  season: Season;
  light: LightMode;
  phase: number;
  reduced: boolean;
  camera: Camera;
  onDistrict: (name: string) => void;
  onPick: (id: string) => void;
}

function pointInPoly(x: number, y: number, poly: { x: number; y: number }[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const hit = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function districtFor(x: number, y: number): string {
  if (pointInPoly(x, y, CASTLE_INNER)) return 'Edo Castle';
  if (Math.hypot(x - 250, y - 548) < 190) return 'Nihonbashi';
  if (Math.hypot(x - 140, y - 290) < 210) return 'Dōsan-bori Canal';
  if (Math.hypot(x - 985, y - -770) < 300) return 'Asakusa · Senso-ji';
  if (x > 1150 || y > 1000) return 'Outer Plain';
  if (y > 180 && y < 950 && x > -500) return 'Merchant Quarter';
  if (y < -120 && x > -900) return 'Samurai District';
  if (y < -600) return 'Kanda Settlements';
  return 'Edo Castle Town';
}

export function EdoWorld({
  season,
  light,
  phase,
  reduced,
  camera: cameraProp,
  onDistrict,
  onPick,
}: WorldProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const worldRef = useRef<SVGGElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef<Camera>(cameraProp);
  const lifeRef = useRef<LifeSystem | null>(null);
  const [detail, setDetail] = useState<0 | 1 | 2 | 3>(0);
  const detailRef = useRef(0);
  const lodTimer = useRef(0);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragState = useRef<{ moved: number; lastX: number; lastY: number; pinchDist: number } | null>(
    null,
  );
  const lastDistrict = useRef('');
  const cullRef = useRef<() => void>(() => {});

  const population = useMemo(() => makePopulation(), []);

  /* ------------------------- resize ------------------------- */
  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const resize = () => {
      const r = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(r.width * dpr));
      canvas.height = Math.max(1, Math.floor(r.height * dpr));
      canvas.style.width = `${r.width}px`;
      canvas.style.height = `${r.height}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cameraRef.current.setViewport(r.width, r.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    window.addEventListener('resize', resize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  /* ------------------------- wheel zoom ------------------------- */
  /* React attaches `wheel` passively at the root, which makes preventDefault
     a no-op and lets the page scroll under the map. Use a native
     non-passive listener on the host element instead.                      */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = host.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const factor = Math.exp(-e.deltaY * 0.0016);
      cameraRef.current.zoomAt(px, py, factor);
    };
    host.addEventListener('wheel', onWheel, { passive: false });
    return () => host.removeEventListener('wheel', onWheel);
  }, []);

  /* ------------------------- life system ------------------------- */
  useEffect(() => {
    if (!canvasRef.current) return;
    const life = new LifeSystem(canvasRef.current, cameraRef.current);
    life.configure({
      citizens: population.citizens,
      boats: population.boats,
      carts: population.carts,
      paths: WALK_PATHS,
      boatPaths: BOAT_PATHS,
      cartPaths: CART_PATHS,
      trees: TREES,
    });
    life.setSettings({ reduced, season, light });
    lifeRef.current = life;
    const dbg = window as unknown as { __edoLife?: LifeSystem };
    dbg.__edoLife = life;
    return () => {
      lifeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [population]);

  useEffect(() => {
    lifeRef.current?.setSettings({ season, light, reduced });
  }, [season, light, reduced]);

  /* ------------------------- main loop ------------------------- */
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let districtClock = 0;
    let cullClock = 0;
    const cam = cameraRef.current;
    const frame = (now: number) => {
      /* the first rAF timestamp can predate the performance.now() we
         captured, so the delta may be negative — clamp it, otherwise the
         camera's exponential interpolation runs backwards and the zoom
         can flip through zero. */
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      cam.update(dt);
      const dbg = window as unknown as { __edoFrames?: number };
      dbg.__edoFrames = (dbg.__edoFrames ?? 0) + 1;

      // level of detail with hysteresis
      const z = cam.zoom;
      const want: 0 | 1 | 2 | 3 = z < 0.62 ? 0 : z < 1.25 ? 1 : z < 2.3 ? 2 : 3;
      if (want !== detailRef.current) {
        lodTimer.current += dt;
        if (lodTimer.current > 0.22) {
          lodTimer.current = 0;
          detailRef.current = want;
          setDetail(want);
        }
      } else {
        lodTimer.current = 0;
      }
      const root = worldRef.current?.parentElement;
      if (root) {
        const cls = `lod-${detailRef.current}`;
        if (!root.classList.contains(cls)) {
          root.classList.remove('lod-0', 'lod-1', 'lod-2', 'lod-3');
          root.classList.add(cls);
        }
      }

      cam.apply(worldRef.current);

      /* switch off whatever has left the view */
      cullClock += dt;
      if (cullClock > 0.06) {
        cullClock = 0;
        cullRef.current();
      }

      const life = lifeRef.current;
      if (life) {
        life.setSettings({ alpha: phaseRef.current >= 8 ? 1 : 0 });
        life.update(dt);
        life.draw();
      }

      districtClock += dt;
      if (districtClock > 0.4) {
        districtClock = 0;
        const d = districtFor(cam.x, cam.y);
        if (d !== lastDistrict.current) {
          lastDistrict.current = d;
          onDistrict(d);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [onDistrict]);

  /* ------------------------- input ------------------------- */
  const localPoint = (e: { clientX: number; clientY: number }) => {
    const host = hostRef.current;
    if (!host) return { x: 0, y: 0 };
    const r = host.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const p = localPoint(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 1) {
      dragState.current = { moved: 0, lastX: p.x, lastY: p.y, pinchDist: 0 };
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      dragState.current = {
        moved: 999,
        lastX: p.x,
        lastY: p.y,
        pinchDist: Math.hypot(a.x - b.x, a.y - b.y),
      };
    }
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const p = localPoint(e);
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, p);
    const st = dragState.current;
    if (!st) return;

    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (st.pinchDist > 0 && dist > 0) {
        const factor = dist / st.pinchDist;
        cameraRef.current.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, factor);
        st.pinchDist = dist;
      }
      return;
    }

    const dx = p.x - st.lastX;
    const dy = p.y - st.lastY;
    st.lastX = p.x;
    st.lastY = p.y;
    st.moved += Math.abs(dx) + Math.abs(dy);
    cameraRef.current.panBy(dx, dy);
  }, []);

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    const st = dragState.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      if (st && st.moved < 7) {
        const p = localPoint(e);
        const plan = cameraRef.current.toPlan(p.x, p.y);
        const id = pickLandmark(plan.x, plan.y);
        if (id) onPick(id);
      }
      dragState.current = null;
    }
  }, [onPick]);

  const onDoubleClick = useCallback((e: React.MouseEvent) => {
    const p = localPoint(e);
    const plan = cameraRef.current.toPlan(p.x, p.y);
    const id = pickLandmark(plan.x, plan.y);
    const lm = LANDMARKS.find((l) => l.id === id);
    if (lm) {
      cameraRef.current.flyTo(lm.x, lm.y, lm.zoom);
      onPick(lm.id);
    } else {
      cameraRef.current.flyTo(plan.x, plan.y, Math.min(ZOOM.MAX, cameraRef.current.tzoom * 1.8));
    }
  }, [onPick]);

  /* ------------------------- world content ------------------------- */
  type WorldItem = { d: number; k: string; n: ReactNode; x: number; y: number };
  const sorted = useMemo(() => {
    const items: WorldItem[] = [];
    for (const b of BUILDINGS) {
      items.push({
        d: b.x + b.y,
        k: b.id,
        x: b.x,
        y: b.y,
        n: <BuildingView b={b} light={light} detail={detail} />,
      });
    }
    for (const t of TREES) {
      items.push({ d: t.x + t.y, k: t.id, x: t.x, y: t.y, n: <TreeView t={t} /> });
    }
    // way-side shrines and tea pavilions in the rural and Kanda districts
    const shrines: Array<[number, number, number]> = [
      [1600, -420, 0.3],
      [1520, 120, -0.4],
      [-780, 1180, 0.2],
      [420, 1320, 0.5],
      [-100, -1560, 0.1],
      [300, -1560, -0.2],
      [-1300, -1180, 0.4],
      [1020, -1280, 0.25],
    ];
    shrines.forEach(([sx, sy, sr], i) => {
      items.push({
        d: sx + sy,
        k: `shrine-${i}`,
        x: sx,
        y: sy,
        n: <WaysideShrine x={sx} y={sy} rot={sr} />,
      });
    });
    const pavilions: Array<[number, number, number]> = [
      [1660, -440, 0.3],
      [1580, 100, -0.4],
      [500, -1460, 0.15],
    ];
    pavilions.forEach(([px, py, pr], i) => {
      items.push({
        d: px + py,
        k: `tea-${i}`,
        x: px,
        y: py,
        n: <TeaPavilion x={px} y={py} rot={pr} />,
      });
    });
    for (const e of rampartEdges()) {
      items.push({
        d: e.depth,
        k: `rampart-${e.i}`,
        x: (e.a.x + e.b.x) / 2,
        y: (e.a.y + e.b.y) / 2,
        n: <RampartEdgeView e={e} detail={detail} />,
      });
    }
    items.sort((a, b) => a.d - b.d);
    return items;
  }, [detail, light]);

  /* ---- viewport culling --------------------------------------------
     The town is far larger than the screen.  Every structure keeps its
     place in the depth-sorted list, but the ones outside the view are
     switched off so the browser never has to paint them.  Only the
     handful that actually change state are touched each frame.        */
  const itemRefs = useRef(new Map<string, SVGGElement>());
  const itemShown = useRef(new Map<string, boolean>());
  const sortedRef = useRef(sorted);
  sortedRef.current = sorted;

  const cull = useCallback(() => {
    const cam = cameraRef.current;
    const b = cam.visibleBounds();
    const pad = 90;
    const x0 = b.x0 - pad;
    const x1 = b.x1 + pad;
    const y0 = b.y0 - pad;
    const y1 = b.y1 + pad;
    const items = sortedRef.current;
    const shown = itemShown.current;
    const refs = itemRefs.current;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const vis = it.x >= x0 && it.x <= x1 && it.y >= y0 && it.y <= y1;
      if (shown.get(it.k) === vis) continue;
      shown.set(it.k, vis);
      const el = refs.get(it.k);
      if (!el) continue;
      if (vis) el.removeAttribute('display');
      else el.setAttribute('display', 'none');
    }
  }, []);

  /* re-apply the cull whenever the tree is rebuilt */
  useEffect(() => {
    itemShown.current.clear();
    cull();
  }, [sorted, cull]);

  cullRef.current = cull;

  const reveal = (n: number) => ({ opacity: phase >= n ? 1 : 0, transition: 'opacity 1.9s ease' });

  return (
    <div className="world-host" ref={hostRef}>
      <svg
        ref={svgRef}
        className="world-svg"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
        role="application"
        aria-label="Illustrated map of Edo in 1603"
      >
        <defs>
          <pattern id="pat-grass" width="72" height="72" patternUnits="userSpaceOnUse">
            <g
              fill="none"
              stroke="rgba(255,250,225,0.16)"
              strokeWidth="1.2"
              strokeLinecap="round"
            >
              <path d="M 11 20 l 2.2 -5.9 M 13.2 20 l 3.4 -4.6" />
              <path d="M 46 8 l 1.9 -5.1 M 47.9 8 l 3.2 -4" />
              <path d="M 27 51 l 2 -5.6 M 29 51 l 3.3 -4.3" />
              <path d="M 60 62 l 2 -5.3 M 62 62 l 3.2 -4.2" />
              <path d="M 2 64 l 1.9 -4.8" />
              <path d="M 64 27 l 1.7 -4.7 M 65.7 27 l 2.9 -3.7" />
            </g>
            <g fill="rgba(52,54,38,0.2)">
              <circle cx="12" cy="16" r="1.2" />
              <circle cx="27" cy="32" r="1.1" />
              <circle cx="19" cy="66" r="1.3" />
              <circle cx="67" cy="19" r="1" />
              <circle cx="8" cy="45" r="1.1" />
            </g>
          </pattern>
          <pattern id="pat-town" width="42" height="42" patternUnits="userSpaceOnUse">
            <g fill="rgba(74,64,48,0.26)">
              <circle cx="7" cy="10" r="1.4" />
              <circle cx="25" cy="6" r="1" />
              <circle cx="34" cy="24" r="1.2" />
              <circle cx="15" cy="32" r="1.1" />
              <circle cx="39" cy="38" r="1.3" />
              <circle cx="4" cy="39" r="0.9" />
            </g>
            <g stroke="rgba(255,248,226,0.11)" strokeWidth="0.8" fill="none">
              <path d="M 3 20 l 6 -1.4" />
              <path d="M 27 33 l 5 -1" />
              <path d="M 15 17 l 4 -0.8" />
            </g>
          </pattern>
        </defs>
        <g ref={worldRef} className="world-root">
          <g className="reveal" style={reveal(1)}>
            <TerrainView detail={detail} />
          </g>

          {/* castle works and ramparts */}
          <g className="reveal" style={reveal(2)}>
            <CastleWorks detail={detail} />
          </g>

          {/* waterways */}
          <g className="reveal" style={reveal(3)}>
            <CanalWorks detail={detail} />
          </g>

          {/* the bridge */}
          <g className="reveal" style={reveal(4)}>
            <NihonbashiBridge detail={detail} />
          </g>

          {/* depth-sorted world */}
          <g>
            {sorted.map((i) => (
              <g
                key={i.k}
                ref={(el) => {
                  if (el) itemRefs.current.set(i.k, el);
                  else itemRefs.current.delete(i.k);
                }}
              >
                {i.n}
              </g>
            ))}
          </g>

          {/* temple precinct */}
          <g className="reveal" style={reveal(7)}>
            <TemplePrecinct detail={detail} />
          </g>
        </g>
      </svg>
      <canvas ref={canvasRef} className="world-canvas" />
      <div className="light-overlay" aria-hidden="true" />
      <div className="mist-overlay" aria-hidden="true" />
      <div className="paper-overlay" aria-hidden="true" />
      <div className="vignette-overlay" aria-hidden="true" />
    </div>
  );
}

function pickLandmark(x: number, y: number): string | null {
  if (pointInPoly(x, y, CASTLE_INNER)) return 'castle';
  const order = ['nihonbashi', 'sensoji', 'dosanbori', 'merchant', 'samurai', 'kanda'];
  for (const id of order) {
    const lm = LANDMARKS.find((l) => l.id === id)!;
    const r = LANDMARK_HIT_RADIUS[id] ?? 150;
    if (Math.hypot(x - lm.x, y - lm.y) < r) return id;
  }
  return null;
}
