/* ------------------------------------------------------------------
   EDO 1603 — architectural renderer
   Every structure is constructed from real components: posts, lintels,
   plaster panels, layered eaves with concave (sori) profiles, ridge
   caps, tile ribs, engawa verandas, shop fronts, noren, scaffolding.
   Nothing is a primitive box.
-------------------------------------------------------------------*/

import type { ReactNode } from 'react';
import { type Pt, localToPlan, polyPoints, project, seg } from './geometry';
import { shade } from './paint';
import { GardenView } from './nature';
import { RoofView } from './roofs';
import type { BuildingSpec, LightMode } from './types';

const SHADOW_DIR: Record<LightMode, { x: number; y: number }> = {
  morning: { x: -0.34, y: 0.40 },
  midday: { x: -0.20, y: 0.26 },
  sunset: { x: -0.62, y: 0.34 },
};

function makeProjector(b: BuildingSpec) {
  const base = b.depth ?? 0;
  return (lx: number, ly: number, z: number): Pt => {
    const pl = localToPlan(b.x, b.y, b.rot, lx, ly);
    return project(pl.x, pl.y, z + base);
  };
}

function keyedPoly(pts: Pt[], attrs: Record<string, string | number>, key: string): ReactNode {
  return <polygon key={key} points={polyPoints(pts)} {...attrs} />;
}

/* ------------------------------------------------------------------ */
/*  the building                                                       */
/* ------------------------------------------------------------------ */

export function BuildingView({
  b,
  light,
  detail,
}: {
  b: BuildingSpec;
  light: LightMode;
  detail: 0 | 1 | 2 | 3;
}): ReactNode {
  const pr = makeProjector(b);
  const hw = b.w / 2;
  const hd = b.d / 2;
  const wood = b.woodColor;
  const wall = b.wallColor;
  const high = detail >= 2;
  const ultra = detail >= 3;

  const out: ReactNode[] = [];
  const key = b.id;

  /* ---- the garden behind the house ----
     A plot without a garden is a yard; a garden is pond, stone lantern,
     water basin and moss.  It is painted before the house so that the
     building sits in front of it. */
  if ((b.extras ?? []).includes('garden') && detail >= 1) {
    const gp = localToPlan(b.x, b.y, b.rot, 0, hd + 15);
    out.push(
      <GardenView
        key={`${key}-garden`}
        x={gp.x}
        y={gp.y}
        rot={b.rot}
        scale={0.8}
        pond={b.family === 'samurai'}
        detail={detail}
      />,
    );
  }

  /* ---- cast shadow: the roof's own footprint, thrown soft and long ----
     The edge of a painted shadow is never ruler-straight, so the
     footprint is walked with a little wobble before it is thrown. */
  const sh = SHADOW_DIR[light];
  const shLen = b.rise + b.h * 0.7;
  const corners: Array<[number, number]> = [
    [hw + b.overhang, -hd - b.overhang],
    [hw + b.overhang, hd + b.overhang],
    [-hw - b.overhang, hd + b.overhang],
    [-hw - b.overhang, -hd - b.overhang],
  ];
  const foot: Pt[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const c = corners[(i + 1) % 4];
    for (let s = 0; s < 3; s++) {
      const t = s / 3;
      const lx = a[0] + (c[0] - a[0]) * t;
      const ly = a[1] + (c[1] - a[1]) * t;
      /* a small sideways wobble, deterministic per building */
      const w = Math.sin(b.x * 0.37 + b.y * 0.21 + i * 2.1 + s * 1.7) * 1.6;
      const p = pr(lx + w * 0.6, ly - w * 0.6, 0);
      foot.push({ x: p.x + sh.x * shLen, y: p.y + sh.y * shLen });
    }
  }
  out.push(
    <polygon
      key={`${key}-shadow`}
      points={polyPoints(foot)}
      fill="#2f2d26"
      opacity={light === 'sunset' ? 0.17 : 0.1}
    />,
  );

  /* ---- footing: the packed earth and stone the house stands on ----
     It is kept flush with the walls and warm in tone; a pale slab
     around every house would read as modern concrete. */
  const footW = hw + 0.5;
  const footD = hd + 0.5;
  const footing: Array<[number, number]> = [
    [footW, -footD],
    [footW, footD],
    [-footW, footD],
    [-footW, -footD],
  ];
  const footBase = footing.map(([lx, ly]) => pr(lx, ly, 0));
  const footTop = footing.map(([lx, ly]) => pr(lx, ly, 3.4));
  out.push(
    <g key={`${key}-plinth`}>
      {keyedPoly(footBase, { fill: '#6B5C48' }, 'pl0')}
      {keyedPoly(footTop, { fill: '#7A6B52' }, 'pl1')}
    </g>,
  );

  /* ---- walls ---- */
  const faces: Array<{ a: [number, number]; b: [number, number]; n: [number, number] }> = [
    { a: [hw, -hd], b: [hw, hd], n: [Math.cos(b.rot), Math.sin(b.rot)] },
    { a: [hw, hd], b: [-hw, hd], n: [-Math.sin(b.rot), Math.cos(b.rot)] },
    { a: [-hw, hd], b: [-hw, -hd], n: [-Math.cos(b.rot), -Math.sin(b.rot)] },
    { a: [-hw, -hd], b: [hw, -hd], n: [Math.sin(b.rot), -Math.cos(b.rot)] },
  ];
  const visible = faces.filter((f) => f.n[0] + f.n[1] > 0.06);
  const far = visible.length === 1 ? visible : [visible[1], visible[0]];

  for (const f of far) {
    const a0 = pr(f.a[0], f.a[1], 3.4);
    const a1 = pr(f.b[0], f.b[1], 3.4);
    const a2 = pr(f.b[0], f.b[1], b.h);
    const a3 = pr(f.a[0], f.a[1], b.h);
    const isFront = f.n[0] + f.n[1] > 1.2;
    const fill = isFront ? shade(wall, 6) : shade(wall, -20);
    out.push(
      <g key={`${key}-w-${f.a.join('-')}`}>
        <polygon points={polyPoints([a0, a1, a2, a3])} fill={fill} />
        {detail >= 1 && (
          <g className="d2">
            <polygon
              points={polyPoints([a0, a1, pr(f.a[0], f.a[1], 8.5), pr(f.b[0], f.b[1], 8.5)])}
              fill={shade(wood, -12)}
              opacity={0.9}
            />
            <polygon
              points={polyPoints([pr(f.b[0], f.b[1], b.h - 4.6), pr(f.a[0], f.a[1], b.h - 4.6), a3, a2])}
              fill={shade(wood, -6)}
              opacity={0.95}
            />
            {(() => {
              const len = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
              const n = Math.max(2, Math.round(len / 7));
              const parts: string[] = [];
              for (let i = 0; i <= n; i++) {
                const t = i / n;
                const lx = f.a[0] + (f.b[0] - f.a[0]) * t;
                const ly = f.a[1] + (f.b[1] - f.a[1]) * t;
                parts.push(seg(pr(lx, ly, 8.5), pr(lx, ly, b.h - 4.6)));
              }
              return (
                <path
                  d={parts.join('')}
                  fill="none"
                  stroke={shade(wood, -26)}
                  strokeWidth={1.5}
                  opacity={0.85}
                />
              );
            })()}
          </g>
        )}
        {high && (
          <g className="d2">
            {/* plaster infill panels between the posts */}
            {(() => {
              const len = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
              const n = Math.max(1, Math.round(len / 14));
              const panels: ReactNode[] = [];
              for (let i = 0; i < n; i++) {
                const t0 = i / n + 0.045;
                const t1 = (i + 1) / n - 0.045;
                const l0x = f.a[0] + (f.b[0] - f.a[0]) * t0;
                const l0y = f.a[1] + (f.b[1] - f.a[1]) * t0;
                const l1x = f.a[0] + (f.b[0] - f.a[0]) * t1;
                const l1y = f.a[1] + (f.b[1] - f.a[1]) * t1;
                const z0 = b.family === 'merchant' && b.extras?.includes('shopFront') ? 9 : 9.5;
                const z1 = b.h - 5.5;
                const q = [
                  pr(l0x, l0y, z0),
                  pr(l1x, l1y, z0),
                  pr(l1x, l1y, z1),
                  pr(l0x, l0y, z1),
                ];
                panels.push(
                  <polygon
                    key={i}
                    points={polyPoints(q)}
                    fill={
                      b.family === 'merchant' && b.extras?.includes('shopFront')
                        ? '#2e2a24'
                        : isFront
                          ? shade(wall, 14)
                          : shade(wall, -8)
                    }
                    opacity={b.family === 'merchant' && b.extras?.includes('shopFront') ? 0.85 : 0.95}
                  />,
                );
                // shoji lattice
                if (b.extras?.includes('shoji') || b.family === 'samurai' || b.family === 'castle') {
                  const parts: string[] = [];
                  const cols = Math.max(2, Math.round(((t1 - t0) * len) / 5));
                  for (let c = 1; c < cols; c++) {
                    const tc = t0 + ((t1 - t0) * c) / cols;
                    const cx = f.a[0] + (f.b[0] - f.a[0]) * tc;
                    const cy = f.a[1] + (f.b[1] - f.a[1]) * tc;
                    parts.push(seg(pr(cx, cy, z0), pr(cx, cy, z1)));
                  }
                  const rows = Math.max(1, Math.round((z1 - z0) / 8));
                  for (let r = 1; r <= rows; r++) {
                    const zr = z0 + ((z1 - z0) * r) / (rows + 1);
                    parts.push(seg(pr(l0x, l0y, zr), pr(l1x, l1y, zr)));
                  }
                  panels.push(
                    <path
                      key={`${i}-lat`}
                      d={parts.join('')}
                      fill="none"
                      stroke={shade(wood, -40)}
                      strokeWidth={0.55}
                      opacity={0.62}
                    />,
                  );
                }
              }
              return panels;
            })()}
          </g>
        )}
        {ultra && (
          <g className="d3">
            {/* plank texture on the lower timber band */}
            {(() => {
              const len = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
              const n = Math.max(3, Math.round(len / 4));
              const parts: string[] = [];
              for (let i = 1; i < n; i++) {
                const t = i / n;
                const lx = f.a[0] + (f.b[0] - f.a[0]) * t;
                const ly = f.a[1] + (f.b[1] - f.a[1]) * t;
                parts.push(seg(pr(lx, ly, 3.4), pr(lx, ly, b.h)));
              }
              return (
                <path
                  d={parts.join('')}
                  fill="none"
                  stroke={shade(wood, -30)}
                  strokeWidth={0.4}
                  opacity={0.4}
                />
              );
            })()}
          </g>
        )}
      </g>,
    );
  }

  /* ---- engawa veranda ---- */
  if (b.extras?.includes('veranda') || b.family === 'samurai' || b.family === 'castle') {
    const vw = hw + 3.4;
    const vd = hd + 3.4;
    const deck: Pt[] = [
      pr(vw, -vd, 4.6),
      pr(vw, vd, 4.6),
      pr(-vw, vd, 4.6),
      pr(-vw, -vd, 4.6),
    ];
    const deckTop: Pt[] = [
      pr(vw, -vd, 6.1),
      pr(vw, vd, 6.1),
      pr(-vw, vd, 6.1),
      pr(-vw, -vd, 6.1),
    ];
    out.push(
      <g key={`${key}-veranda`} className="d1">
        {keyedPoly(deck, { fill: shade(wood, -34) }, 'deck')}
        {keyedPoly(deckTop, { fill: shade(wood, -12) }, 'deckTop')}
      </g>,
    );
    /* the boards of the deck */
    if (detail >= 2) {
      const parts: string[] = [];
      const n = Math.max(3, Math.round((vw * 2) / 5));
      for (let i = 1; i < n; i++) {
        const lx = -vw + (vw * 2 * i) / n;
        parts.push(seg(pr(lx, -vd, 6.2), pr(lx, vd, 6.2)));
      }
      out.push(
        <path
          key={`${key}-deckplanks`}
          className="d2"
          d={parts.join('')}
          fill="none"
          stroke={shade(wood, -34)}
          strokeWidth={0.55}
          opacity={0.6}
        />,
      );
    }
  }

  /* ---- roof ---- */
  out.push(<RoofView key={`${key}-roof`} b={b} detail={detail} />);

  /* ---- extras ---- */
  const extras = b.extras ?? [];

  if (extras.includes('shopFront') && detail >= 1) {
    const front = far[far.length - 1] ?? visible[0];
    const len = Math.hypot(front.b[0] - front.a[0], front.b[1] - front.a[1]);
    const n = Math.max(1, Math.round(len / 16));
    const goods: ReactNode[] = [];
    for (let i = 0; i < n; i++) {
      const t0 = i / n + 0.08;
      const t1 = (i + 1) / n - 0.08;
      const l0x = front.a[0] + (front.b[0] - front.a[0]) * t0;
      const l0y = front.a[1] + (front.b[1] - front.a[1]) * t0;
      const l1x = front.a[0] + (front.b[0] - front.a[0]) * t1;
      const l1y = front.a[1] + (front.b[1] - front.a[1]) * t1;
      const board = [
        pr(l0x, l0y, 4.6),
        pr(l1x, l1y, 4.6),
        pr(l1x, l1y, 7),
        pr(l0x, l0y, 7),
      ];
      goods.push(
        <g key={i}>
          <polygon points={polyPoints(board)} fill="#8C7147" />
          {detail >= 2 && (
            <g className="d2">
              {Array.from({ length: 4 }).map((_, k) => {
                const tt = 0.15 + k * 0.22;
                const cx = l0x + (l1x - l0x) * tt;
                const cy = l0y + (l1y - l0y) * tt;
                return (
                  <ellipse
                    key={k}
                    cx={pr(cx, cy, 6).x}
                    cy={pr(cx, cy, 6).y}
                    rx={1.9}
                    ry={1.3}
                    fill={k % 2 ? '#B9A87C' : '#6E7C6A'}
                  />
                );
              })}
            </g>
          )}
        </g>,
      );
    }
    out.push(<g key={`${key}-shop`}>{goods}</g>);
  }

  if (extras.includes('noren') && detail >= 1) {
    const front = far[far.length - 1] ?? visible[0];
    const len = Math.hypot(front.b[0] - front.a[0], front.b[1] - front.a[1]);
    const n = Math.max(2, Math.round(len / 9));
    const clothCols = ['#8E4A3A', '#46586B', '#6B5A3E', '#7A6A55'];
    const col = clothCols[Math.abs(Math.floor(b.x * 7 + b.y * 3)) % clothCols.length];
    const panels: ReactNode[] = [];
    /* the curtain hangs from just under the eave and stops short of the
       ends of the front, where the shop sign is fixed */
    const t0s = 0.14;
    const t1s = 0.94;
    for (let i = 0; i < n; i++) {
      const t0 = t0s + ((t1s - t0s) * i) / n;
      const t1 = t0s + ((t1s - t0s) * (i + 1)) / n;
      const l0x = front.a[0] + (front.b[0] - front.a[0]) * t0;
      const l0y = front.a[1] + (front.b[1] - front.a[1]) * t0;
      const l1x = front.a[0] + (front.b[0] - front.a[0]) * t1;
      const l1y = front.a[1] + (front.b[1] - front.a[1]) * t1;
      const zTop = b.h - 3;
      const zBot = b.h - 10;
      const q = [pr(l0x, l0y, zTop), pr(l1x, l1y, zTop), pr(l1x, l1y, zBot), pr(l0x, l0y, zBot)];
      panels.push(
        <polygon
          key={i}
          points={polyPoints(q)}
          fill={col}
          opacity={0.88}
          stroke={shade(col, -34)}
          strokeWidth={0.3}
        />,
      );
    }
    out.push(<g key={`${key}-noren`} className="d2">{panels}</g>);
  }

  if (extras.includes('awning') && detail >= 1) {
    const front = far[far.length - 1] ?? visible[0];
    const len = Math.hypot(front.b[0] - front.a[0], front.b[1] - front.a[1]);
    const n = Math.max(1, Math.round(len / 16));
    const panels: ReactNode[] = [];
    for (let i = 0; i < n; i++) {
      const t0 = i / n + 0.04;
      const t1 = (i + 1) / n - 0.04;
      const l0x = front.a[0] + (front.b[0] - front.a[0]) * t0;
      const l0y = front.a[1] + (front.b[1] - front.a[1]) * t0;
      const l1x = front.a[0] + (front.b[0] - front.a[0]) * t1;
      const l1y = front.a[1] + (front.b[1] - front.a[1]) * t1;
      const out1 = 6;
      const q = [
        pr(l0x, l0y, b.h - 3),
        pr(l1x, l1y, b.h - 3),
        pr(l1x + out1, l1y + out1, b.h - 13),
        pr(l0x + out1, l0y + out1, b.h - 13),
      ];
      panels.push(
        <polygon key={i} points={polyPoints(q)} fill="#C6B48C" opacity={0.92} stroke="#8E7B57" strokeWidth={0.4} />,
      );
    }
    out.push(<g key={`${key}-awning`} className="d2">{panels}</g>);
  }

  if (extras.includes('sign') && detail >= 1) {
    const front = far[far.length - 1] ?? visible[0];
    /* the board hangs at the near end of the front, clear of the curtain */
    const lx = front.b[0] * 0.93 + front.a[0] * 0.07;
    const ly = front.b[1] * 0.93 + front.a[1] * 0.07;
    const w = Math.min(5, b.w * 0.13);
    const sign = [
      pr(lx - w / 2, ly - 1.4, b.h - 3),
      pr(lx + w / 2, ly - 1.4, b.h - 3),
      pr(lx + w / 2, ly - 1.4, b.h - 14),
      pr(lx - w / 2, ly - 1.4, b.h - 14),
    ];
    out.push(
      <g key={`${key}-sign`} className="d2">
        <polygon points={polyPoints(sign)} fill="#7C6244" stroke="#4A3A28" strokeWidth={0.5} />
        <path
          d={seg(pr(lx, ly, b.h - 2), pr(lx, ly, b.h - 4))}
          fill="none"
          stroke="#4A3A28"
          strokeWidth={0.7}
        />
        {detail >= 2 && (
          <path
            className="d2"
            d={[0, 1, 2]
              .map((i) => seg(pr(lx - w * 0.22, ly - 1.5, b.h - 6 - i * 2.6), pr(lx + w * 0.22, ly - 1.5, b.h - 6 - i * 2.6)))
              .join('')}
            fill="none"
            stroke="#E4D8BE"
            strokeWidth={0.9}
            opacity={0.85}
          />
        )}
      </g>,
    );
  }

  if (extras.includes('lantern') && detail >= 1) {
    const lx = hw + 1.5;
    const ly = hd + 1.5;
    const c = pr(lx, ly, b.h - 12);
    out.push(
      <g key={`${key}-lantern`} className="d2">
        <path
          d={seg(pr(lx, ly, b.h - 1), c)}
          fill="none"
          stroke="#3A3128"
          strokeWidth={0.7}
        />
        <ellipse cx={c.x} cy={c.y} rx={3.2} ry={4.1} fill="#E3D3A8" stroke="#9C7A45" strokeWidth={0.5} />
        {detail >= 2 && (
          <path
            className="d2"
            d={[-2.2, 0, 2.2]
              .map((v) => seg({ x: c.x - 2.9, y: c.y + v }, { x: c.x + 2.9, y: c.y + v }))
              .join('')}
            fill="none"
            stroke="#A98A55"
            strokeWidth={0.4}
            opacity={0.8}
          />
        )}
      </g>,
    );
  }

  if (extras.includes('crates') && detail >= 1) {
    const items: ReactNode[] = [];
    const crateLines: string[] = [];
    for (let i = 0; i < 5; i++) {
      const rr2 = mulberryLocal(b.x + i * 13, b.y + i * 7);
      const lx = hd * 1.25 + rr2() * 9;
      const ly = (rr2() - 0.5) * b.w * 0.6;
      const s = 2.6 + rr2() * 2.4;
      const p = pr(lx, ly, 0);
      items.push(
        <polygon
          key={i}
          points={polyPoints([
            { x: p.x - s, y: p.y - s * 0.5 },
            { x: p.x + s, y: p.y - s * 0.5 },
            { x: p.x + s, y: p.y + s * 0.5 },
            { x: p.x - s, y: p.y + s * 0.5 },
          ])}
          fill={i % 2 ? '#8A7048' : '#75603F'}
          stroke="#4E3E2A"
          strokeWidth={0.4}
        />,
      );
      crateLines.push(seg({ x: p.x - s, y: p.y }, { x: p.x + s, y: p.y }));
    }
    out.push(
      <g key={`${key}-crates`} className="d2">
        {items}
        <path
          d={crateLines.join('')}
          fill="none"
          stroke="#4E3E2A"
          strokeWidth={0.4}
          opacity={0.7}
        />
      </g>,
    );
  }

  if (extras.includes('scaffold') && detail >= 1) {
    const parts: string[] = [];
    const n = 4;
    for (let side = 0; side < 2; side++) {
      const sgn = side === 0 ? 1 : -1;
      const ly = sgn * (hd + 4);
      for (let i = 0; i <= n; i++) {
        const lx = -hw + (b.w * i) / n;
        parts.push(seg(pr(lx, ly, 0), pr(lx, ly, b.h + b.rise * 0.8)));
      }
      for (let lvl = 1; lvl <= 3; lvl++) {
        const z = (b.h * lvl) / 3.4;
        parts.push(seg(pr(-hw, ly, z), pr(hw, ly, z)));
      }
      for (let i = 0; i < n; i++) {
        const x0 = -hw + (b.w * i) / n;
        const x1 = -hw + (b.w * (i + 1)) / n;
        parts.push(seg(pr(x0, ly, 0), pr(x1, ly, b.h * 0.8)));
      }
    }
    out.push(
      <path
        key={`${key}-scaffold`}
        className="d2"
        d={parts.join('')}
        fill="none"
        stroke="#8E7049"
        strokeWidth={1.2}
        opacity={0.88}
      />,
    );
  }

  if (extras.includes('banner') && detail >= 1) {
    const lx = hw + 3;
    const ly = 0;
    const top = pr(lx, ly, b.h + b.rise * 0.5);
    const bot = pr(lx, ly, 0);
    out.push(
      <g key={`${key}-banner`} className="d2">
        <line x1={bot.x} y1={bot.y} x2={top.x} y2={top.y} stroke="#4A3B2A" strokeWidth={1.1} />
        <polygon
          points={polyPoints([
            pr(lx, ly, b.h + b.rise * 0.46),
            pr(lx + 5.5, ly + 1.2, b.h + b.rise * 0.44),
            pr(lx + 5.5, ly + 1.2, b.h + b.rise * 0.1),
            pr(lx, ly, b.h + b.rise * 0.12),
          ])}
          fill="#A74738"
          opacity={0.92}
        />
      </g>,
    );
  }

  if (extras.includes('finial') && detail >= 1) {
    const c = pr(0, 0, b.h + b.rise);
    out.push(
      <g key={`${key}-finial`} className="d2">
        <path
          d={`M ${c.x} ${c.y - 12} q 4 3 1 8 q 4 2 0 6 l -3 2 l -3 -2 q -4 -4 0 -6 q -3 -5 1 -8 z`}
          fill="#7E7348"
          stroke="#4F472C"
          strokeWidth={0.5}
        />
      </g>,
    );
  }

  return (
    <g key={key} data-building={b.id}>
      {out}
    </g>
  );
}

/* small deterministic noise helper */
function mulberryLocal(a: number, b: number) {
  let s = Math.floor(a * 7919 + b * 104729) >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export { shade };
