/* ------------------------------------------------------------------
   EDO 1603 — terrain, water, fields and roads
-------------------------------------------------------------------*/

import type { ReactNode } from 'react';
import { type Pt, centroid, mulberry32, offsetPolyline, polyPoints, project, rand, seg } from './geometry';
import {
  BAY_POLY,
  CASTLE_INNER,
  CASTLE_OUTER,
  CASTLE_PLATEAU_Z,
  CITY_ROADS,
  COAST,
  FIELDS,
  NIHONBASHI_RIVER,
  TOWN_RING,
  WATERS,
} from './layout';
import { polyPts } from './nature';

const P = (x: number, y: number, z = 0) => project(x, y, z);

function offsetSide(pts: Pt[], dist: number, side: 1 | -1): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    out.push({ x: pts[i].x - dy * dist * side, y: pts[i].y + dx * dist * side });
  }
  return out;
}

function ribbonPoly(pts: Pt[], width: number): Pt[] {
  const a = offsetSide(pts, width / 2, 1);
  const b = offsetSide(pts, width / 2, -1);
  return [...a, ...b.reverse()];
}

/* ------------------------------------------------------------------ */

export function TerrainView({ detail }: { detail: number }): ReactNode {
  const out: ReactNode[] = [];

  /* base ground */
  out.push(
    <polygon
      key="ground"
      points={polyPoints([
        P(-3400, -3400),
        P(3400, -3400),
        P(3400, 3400),
        P(-3400, 3400),
      ])}
      className="ground"
    />,
  );
  /* ground grain — a tiled pattern of grass tufts keeps the land alive */
  out.push(
    <polygon
      key="ground-grain"
      points={polyPoints([
        P(-3400, -3400),
        P(3400, -3400),
        P(3400, 3400),
        P(-3400, 3400),
      ])}
      fill="url(#pat-grass)"
      className="ground-grain"
    />,
  );

  /* ---- the built-up ground: packed earth and gravel, not meadow ----
     The edge of a town is never a straight line: it frays into
     gardens, paddies and hamlets.  TOWN_RING carries that wander. */
  const townPts = polyPoints(TOWN_RING.map((p) => P(p.x, p.y)));
  out.push(<polygon key="town-ground" points={townPts} className="town-ground" />);
  out.push(
    <polygon key="town-grain" points={townPts} fill="url(#pat-town)" className="town-grain" />,
  );

  /* ---- kitchen gardens and vacant lots within the town --------------
     A working town was not a solid mass of roofs: between the houses
     lay vegetable plots, gardens and yards.  These are painted as soft
     irregular patches so the ground reads as lived-in.                 */
  {
    const rng = mulberry32(4242);
    const plots: ReactNode[] = [];
    for (let i = 0; i < 78; i++) {
      const cx = rand(rng, -1450, 1750);
      const cy = rand(rng, -1350, 950);
      const w = rand(rng, 16, 54);
      const h = rand(rng, 12, 40);
      const pts: Pt[] = [];
      const n = 9;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const rr = 0.62 + Math.sin(a * 3 + i * 1.7) * 0.2 + Math.cos(a * 2 + i) * 0.14;
        pts.push(P(cx + Math.cos(a) * w * rr, cy + Math.sin(a) * h * rr));
      }
      plots.push(<polygon key={i} points={polyPoints(pts)} className="town-plot" />);
    }
    out.push(<g key="town-plots" className="d1">{plots}</g>);
  }

  /* ---- scattered ground marks: tufts, ruts and stones --------------- */
  {
    const rng = mulberry32(9191);
    const parts: string[] = [];
    for (let i = 0; i < 900; i++) {
      const cx = rand(rng, -1500, 1800);
      const cy = rand(rng, -1400, 1000);
      const a = rand(rng, 0, Math.PI * 2);
      const l = rand(rng, 3, 9);
      const p = P(cx, cy);
      const q = P(cx + Math.cos(a) * l, cy + Math.sin(a) * l);
      parts.push(seg(p, q));
    }
    out.push(
      <path
        key="ground-marks"
        className="d2 ground-mark"
        d={parts.join('')}
        fill="none"
        strokeWidth={0.9}
      />,
    );
  }

  /* ---- dry land tone variation: broad painterly patches ---- */
  out.push(
    <g key="patches" className="d1">
      {[
        [-1650, 100, 700, 620],
        [250, -1450, 1500, 520],
        [1650, -250, 700, 900],
        [-300, 1250, 1600, 340],
      ].map(([cx, cy, w, h], i) => {
        const pts: Pt[] = [];
        const n = 14;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          const rr = 0.5 + Math.sin(a * 3 + i) * 0.16 + Math.cos(a * 2 + i) * 0.12;
          pts.push(P(cx + Math.cos(a) * w * rr, cy + Math.sin(a) * h * rr));
        }
        return <polygon key={i} points={polyPoints(pts)} className="ground-patch" />;
      })}
    </g>,
  );

  /* ---- paddy fields ----
     A Japanese rice paddy is a shallow basin divided by raised earth
     bunds.  Painted from above they read as irregular, slightly
     trapezoidal cells of green and ochre separated by dark ridges,
     with a film of standing water catching the sky in the low ones. */
  const fieldEls: ReactNode[] = [];
  const furrowParts: string[] = [];
  const bundParts: string[] = [];
  const sheenParts: string[] = [];
  const strawStacks: string[] = [];
  FIELDS.forEach((f, fi) => {
    const rng = mulberry32(4400 + fi * 37);
    const c = Math.cos(f.rot);
    const s = Math.sin(f.rot);
    const corner = (lx: number, ly: number, z = 0): Pt =>
      P(f.x + lx * c - ly * s, f.y + lx * s + ly * c, z);

    /* an irregular cell: the four corners wander a little and each edge
       bends between them, the way a bund follows the ground */
    const corners: Array<[number, number]> = [
      [-f.w / 2, -f.d / 2],
      [f.w / 2, -f.d / 2],
      [f.w / 2, f.d / 2],
      [-f.w / 2, f.d / 2],
    ];
    const edges: Array<Array<[number, number]>> = [];
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const e: Array<[number, number]> = [[a[0], a[1]]];
      for (let sIdx = 1; sIdx < 3; sIdx++) {
        const t = sIdx / 3;
        e.push([
          a[0] + (b[0] - a[0]) * t + (rng() - 0.5) * f.w * 0.08,
          a[1] + (b[1] - a[1]) * t + (rng() - 0.5) * f.d * 0.1,
        ]);
      }
      e.push([b[0], b[1]]);
      edges.push(e);
    }
    const ring: Array<[number, number]> = [];
    for (let i = 0; i < 4; i++) {
      for (let sIdx = 0; sIdx < 3; sIdx++) ring.push(edges[i][sIdx]);
    }
    const q = ring.map(([lx, ly]) => corner(lx, ly));
    const pts = polyPoints(q);
    const rice = f.kind === 'rice';
    fieldEls.push(
      <polygon key={f.id} points={pts} className={rice ? 'field-rice' : 'field-dry'} />,
    );

    /* every field was flooded or worked at a slightly different moment,
       so no two carry quite the same tone */
    const tone = rng();
    fieldEls.push(
      <polygon
        key={`${f.id}-tone`}
        points={pts}
        fill={tone > 0.5 ? '#f2e7c4' : '#231f14'}
        opacity={0.02 + rng() * 0.045}
      />,
    );

    /* the bund: a raised earth ridge round the cell */
    const bund = ring
      .map(([lx, ly], i) => {
        const q2 = corner(lx, ly);
        return `${i === 0 ? 'M' : 'L'}${q2.x.toFixed(1)} ${q2.y.toFixed(1)}`;
      })
      .join('');
    bundParts.push(`${bund}Z`);

    /* standing water in the low paddies, catching a pale sky */
    if (rice && detail >= 1) {
      const inset: Array<[number, number]> = ring.map(([lx, ly]) => [lx * 0.87, ly * 0.84]);
      sheenParts.push(
        `${inset
          .map(([lx, ly], i) => {
            const q2 = corner(lx, ly);
            return `${i === 0 ? 'M' : 'L'}${q2.x.toFixed(1)} ${q2.y.toFixed(1)}`;
          })
          .join('')}Z`,
      );
    }

    /* furrows run between the two long edges, and bend with them so
       they never wander off the plot */
    if (detail >= 2) {
      const n = Math.max(2, Math.round(f.d / 13));
      const onEdge = (e: Array<[number, number]>, u: number): [number, number] => {
        const t = u * (e.length - 1);
        const i = Math.min(e.length - 2, Math.floor(t));
        const k = t - i;
        return [e[i][0] + (e[i + 1][0] - e[i][0]) * k, e[i][1] + (e[i + 1][1] - e[i][1]) * k];
      };
      const top = edges[0];
      const bot = edges[2];
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        const a = onEdge(top, u);
        const b = onEdge(bot, 1 - u);
        furrowParts.push(seg(corner(a[0], a[1]), corner(b[0], b[1])));
      }
    }

    /* a rice-straw stack standing in the plot while the sheaves dry */
    if (detail >= 1 && rng() < 0.16) {
      const sx = rand(rng, -f.w * 0.28, f.w * 0.28);
      const sy = rand(rng, -f.d * 0.24, f.d * 0.24);
      const r = 8 + rng() * 3;
      const hh = 13 + rng() * 7;
      const A = corner(sx - r, sy);
      const B = corner(sx + r, sy);
      const T = corner(sx, sy, hh);
      const F = corner(sx, sy + r * 1.15);
      strawStacks.push(
        `M${A.x.toFixed(1)} ${A.y.toFixed(1)}` +
          `Q${(T.x - r * 0.35).toFixed(1)} ${(T.y + hh * 0.12).toFixed(1)} ${T.x.toFixed(1)} ${T.y.toFixed(1)}` +
          `Q${(T.x + r * 0.35).toFixed(1)} ${(T.y + hh * 0.12).toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}` +
          `Q${F.x.toFixed(1)} ${F.y.toFixed(1)} ${A.x.toFixed(1)} ${A.y.toFixed(1)}Z`,
      );
    }
  });
  out.push(<g key="fields">{fieldEls}</g>);
  if (detail >= 1 && strawStacks.length) {
    out.push(
      <path
        key="straw"
        className="field-straw d1"
        d={strawStacks.join('')}
        strokeLinejoin="round"
      />,
    );
  }
  if (detail >= 1 && sheenParts.length) {
    out.push(
      <path key="field-sheen" className="field-sheen d1" d={sheenParts.join('')} fillRule="evenodd" />,
    );
  }
  if (bundParts.length) {
    out.push(
      <path key="field-bunds" className="field-bund" d={bundParts.join('')} fillRule="evenodd" />,
    );
  }
  if (detail >= 2 && furrowParts.length) {
    out.push(
      <path
        key="furrows"
        className="field-furrow d2"
        d={furrowParts.join('')}
        strokeWidth={0.8}
      />,
    );
  }

  /* ---- coastal sand + tidal flats ---- */
  const landward = offsetSide(COAST, 42, 1);
  const sand = [...offsetSide(COAST, 42, 1), ...offsetSide(COAST, 4, 1).reverse()];
  out.push(
    <g key="sand">
      <polygon points={polyPoints(sand.map((p) => P(p.x, p.y)))} className="coast-sand" />
      <polygon points={polyPoints(landward.map((p) => P(p.x, p.y)))} className="coast-marsh" opacity={0.45} />
    </g>,
  );

  /* ---- the Nihonbashi embankments: timber revetment along both banks ---- */
  const riverBanks: ReactNode[] = [];
  {
    const half = 61;
    for (const side of [1, -1] as const) {
      const edge = offsetPolyline(NIHONBASHI_RIVER, half, side);
      for (let i = 0; i < edge.length - 1; i++) {
        const a = edge[i];
        const c = edge[i + 1];
        riverBanks.push(
          <polygon
            key={`rv${side}-${i}`}
            points={polyPoints([P(a.x, a.y, 0), P(c.x, c.y, 0), P(c.x, c.y, 8), P(a.x, a.y, 8)])}
            fill="#5E4E38"
          />,
        );
        riverBanks.push(
          <polygon
            key={`rc${side}-${i}`}
            points={polyPoints([P(a.x, a.y, 8), P(c.x, c.y, 8), P(c.x, c.y, 9.6), P(a.x, a.y, 9.6)])}
            fill="#4C3F2D"
          />,
        );
      }
    }
  }
  out.push(<g key="river-revetment">{riverBanks}</g>);

  /* ---- water ---- */
  const waterEls: ReactNode[] = [];
  WATERS.forEach((w) => {
    const pts = w.poly.map((p) => P(p.x, p.y));
    const ptStr = polyPoints(pts);
    // shallow rim: a pale band hugging the bank
    waterEls.push(
      <polygon
        key={`${w.id}-shoal`}
        points={ptStr}
        className="water-shoal"
        fill="none"
        strokeWidth={w.kind === 'bay' ? 22 : 13}
        fillRule={w.id === 'moat' ? 'evenodd' : undefined}
      />,
    );
    waterEls.push(
      <polygon
        key={w.id}
        points={ptStr}
        className={`water water-${w.kind}`}
        fillRule={w.id === 'moat' ? 'evenodd' : undefined}
      />,
    );
    if (w.kind !== 'moat') {
      waterEls.push(
        <polygon
          key={`${w.id}-edge`}
          points={ptStr}
          className={`water-edge water-edge-${w.kind}`}
          fill="none"
          strokeWidth={1.4}
        />,
      );
    }
  });
  // moat inner edge
  waterEls.push(
    <polygon
      key="moat-inner"
      points={polyPoints(CASTLE_INNER.map((p) => P(p.x, p.y)))}
      className="water-edge"
      fill="none"
      strokeWidth={1.2}
    />,
  );
  waterEls.push(
    <polygon
      key="moat-outer"
      points={polyPoints(CASTLE_OUTER.map((p) => P(p.x, p.y)))}
      className="water-edge"
      fill="none"
      strokeWidth={1.2}
    />,
  );
  out.push(<g key="waters">{waterEls}</g>);

  /* ---- river glints & current lines ---- */
  if (detail >= 2) {
    const glints: ReactNode[] = [];
    NIHONBASHI_RIVER.forEach((p, i) => {
      for (let k = -1; k <= 1; k++) {
        const q = P(p.x + k * 26, p.y + k * 14, 0);
        glints.push(
          <line
            key={`${i}-${k}`}
            x1={q.x - 12}
            y1={q.y}
            x2={q.x + 16}
            y2={q.y}
            className="water-glint"
            strokeWidth={0.8}
          />,
        );
      }
    });
    out.push(<g key="glints" className="d2">{glints}</g>);
  }

  /* ---- roads ---- */
  const roadEls: ReactNode[] = [];
  CITY_ROADS.forEach((r) => {
    const poly = ribbonPoly(r.pts, r.width);
    roadEls.push(
      <g key={r.id}>
        <polygon points={polyPoints(poly.map((p) => P(p.x, p.y)))} className={`road road-${r.kind}`} />
        {r.kind !== 'path' && detail >= 2 && (
          <g className="d2">
            {r.pts.map((p, i) => {
              const q = P(p.x, p.y);
              return (
                <ellipse key={i} cx={q.x} cy={q.y} rx={r.width * 0.22} ry={r.width * 0.1} className="road-stone" />
              );
            })}
          </g>
        )}
      </g>,
    );
  });
  out.push(<g key="roads">{roadEls}</g>);

  /* ---- castle plateau & ramparts ---- */
  const c = centroid(CASTLE_INNER);
  const topRing = CASTLE_INNER.map((p) => ({
    x: p.x + (c.x - p.x) * 0.03,
    y: p.y + (c.y - p.y) * 0.03,
  }));
  const plateau = topRing.map((p) => P(p.x, p.y, CASTLE_PLATEAU_Z));
  out.push(
    <g key="plateau">
      <polygon points={polyPoints(plateau)} className="castle-ground" />
    </g>,
  );

  return <g key="terrain">{out}</g>;
}

/* ------------------------------------------------------------------ */
/*  Castle ramparts — drawn edge by edge so that they occlude          */
/*  correctly against the buildings inside the bailey.                  */
/* ------------------------------------------------------------------ */

export interface RampartEdge {
  i: number;
  a: Pt;
  b: Pt;
  at: Pt;
  bt: Pt;
  depth: number;
}

export function rampartEdges(): RampartEdge[] {
  const c = centroid(CASTLE_INNER);
  const out: RampartEdge[] = [];
  for (let i = 0; i < CASTLE_INNER.length; i++) {
    const a = CASTLE_INNER[i];
    const b = CASTLE_INNER[(i + 1) % CASTLE_INNER.length];
    const at = { x: a.x + (c.x - a.x) * 0.03, y: a.y + (c.y - a.y) * 0.03 };
    const bt = { x: b.x + (c.x - b.x) * 0.03, y: b.y + (c.y - b.y) * 0.03 };
    const nx = b.y - a.y;
    const ny = a.x - b.x;
    if (nx + ny <= 0) continue; // only viewer-facing walls
    out.push({ i, a, b, at, bt, depth: (a.x + a.y + b.x + b.y) / 4 });
  }
  return out;
}

export function RampartEdgeView({ e, detail }: { e: RampartEdge; detail: number }): ReactNode {
  const base0 = P(e.a.x, e.a.y, 0);
  const base1 = P(e.b.x, e.b.y, 0);
  const top0 = P(e.at.x, e.at.y, CASTLE_PLATEAU_Z);
  const topB = P(e.bt.x, e.bt.y, CASTLE_PLATEAU_Z);
  const mid0 = P(
    e.a.x + (e.at.x - e.a.x) * 0.25,
    e.a.y + (e.at.y - e.a.y) * 0.25,
    CASTLE_PLATEAU_Z * 0.5,
  );
  const mid1 = P(
    e.b.x + (e.bt.x - e.b.x) * 0.25,
    e.b.y + (e.bt.y - e.b.y) * 0.25,
    CASTLE_PLATEAU_Z * 0.5,
  );
  const len = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y);
  /* timber palisade stakes along the crest of the bank */
  const stakes = Math.max(6, Math.round(len / 7));
  return (
    <g key={`rampart-${e.i}`}>
      {/* battered earthen bank (ishigaki) */}
      <polygon points={polyPoints([base0, base1, topB, top0])} className="rampart-stone" />
      {/* lifts of packed earth */}
      {detail >= 1 && (
        <g className="d1">
          {Array.from({ length: 6 }).map((_, k) => {
            const f = (k + 0.5) / 6;
            const z = CASTLE_PLATEAU_Z * f;
            const shrink = f * 0.03;
            const p0 = P(
              e.a.x + (e.at.x - e.a.x) * shrink,
              e.a.y + (e.at.y - e.a.y) * shrink,
              z,
            );
            const p1 = P(
              e.b.x + (e.bt.x - e.b.x) * shrink,
              e.b.y + (e.bt.y - e.b.y) * shrink,
              z,
            );
            return (
              <line
                key={k}
                x1={p0.x}
                y1={p0.y}
                x2={p1.x}
                y2={p1.y}
                className="rampart-course"
                strokeWidth={0.8}
              />
            );
          })}
        </g>
      )}
      {detail >= 2 && (
        <g className="d2">
          {Array.from({ length: Math.max(4, Math.round(len / 16)) }).map((_, k) => {
            const t = (k + 0.5) / Math.max(4, Math.round(len / 16));
            const px = e.a.x + (e.b.x - e.a.x) * t;
            const py = e.a.y + (e.b.y - e.a.y) * t;
            const p = P(px, py, CASTLE_PLATEAU_Z * 0.46);
            return <circle key={k} cx={p.x} cy={p.y} r={2.4} className="rampart-stone-block" />;
          })}
        </g>
      )}
      {/* the palisade of sharpened stakes and its binding rail */}
      {detail >= 1 && (
        <g className="d1">
          {Array.from({ length: stakes }).map((_, k) => {
            const t = (k + 0.5) / stakes;
            const px = e.at.x + (e.bt.x - e.at.x) * t;
            const py = e.at.y + (e.bt.y - e.at.y) * t;
            const foot = P(px, py, CASTLE_PLATEAU_Z - 2);
            const tip = P(px, py, CASTLE_PLATEAU_Z + 8.5);
            return (
              <line
                key={k}
                x1={foot.x}
                y1={foot.y}
                x2={tip.x}
                y2={tip.y}
                className="rampart-stake"
                strokeWidth={2.1}
              />
            );
          })}
        </g>
      )}
      <path
        d={`M ${P(e.at.x, e.at.y, CASTLE_PLATEAU_Z + 4.4).x} ${P(e.at.x, e.at.y, CASTLE_PLATEAU_Z + 4.4).y} L ${P(e.bt.x, e.bt.y, CASTLE_PLATEAU_Z + 4.4).x} ${P(e.bt.x, e.bt.y, CASTLE_PLATEAU_Z + 4.4).y}`}
        className="rampart-coping"
        strokeWidth={1.6}
      />
      <line
        x1={mid0.x}
        y1={mid0.y}
        x2={mid1.x}
        y2={mid1.y}
        stroke="rgba(255,250,235,0.12)"
        strokeWidth={1}
      />
    </g>
  );
}

export { BAY_POLY, polyPts };
