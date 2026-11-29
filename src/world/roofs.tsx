/* ------------------------------------------------------------------
   EDO 1603 — roof construction
   -------------------------------------------------------------------
   A Japanese roof is a curved surface, never a wedge. The slope falls
   steeply from the ridge and flattens towards the eave, where it turns
   upwards again (sori). The eave line is itself concave, lifting at the
   corners. Every roof in the city is grown from that one idea.

   The roof is described by a single profile curve — the height of the
   surface above the eave line as a fraction of the total drop, sampled
   from ridge (t=0) to eave (t=1). Everything else (the tile ribs, the
   eave sweep, the hip ends, the gable boards) is placed on that curve.
   -------------------------------------------------------------------*/

import type { ReactNode } from 'react';
import { type Pt, localToPlan, polyPoints, project } from './geometry';
import { shade } from './paint';
import type { BuildingSpec } from './types';

type Proj = (lx: number, ly: number, z: number) => Pt;

function projector(b: BuildingSpec): Proj {
  const base = b.depth ?? 0;
  return (lx, ly, z) => {
    const pl = localToPlan(b.x, b.y, b.rot, lx, ly);
    return project(pl.x, pl.y, z + base);
  };
}

/* ------------------------------------------------------------------ */
/*  the profile curve                                                  */
/* ------------------------------------------------------------------ */

/** [t, f] — t runs ridge (0) to eave (1); f is the height above the
 *  eave line as a fraction of the total drop. The curve is concave:
 *  steep at the ridge, flattening towards the eave, then turning up. */
const PROF: ReadonlyArray<readonly [number, number]> = [
  [0.0, 1.0],
  [0.12, 0.71],
  [0.26, 0.51],
  [0.42, 0.36],
  [0.58, 0.24],
  [0.72, 0.15],
  [0.84, 0.07],
  [0.92, -0.02],
  [0.97, -0.05],
  [1.0, 0.0],
];

function profF(t: number): number {
  if (t <= 0) return PROF[0][1];
  if (t >= 1) return PROF[PROF.length - 1][1];
  for (let i = 1; i < PROF.length; i++) {
    if (t <= PROF[i][0]) {
      const [t0, f0] = PROF[i - 1];
      const [t1, f1] = PROF[i];
      return f0 + ((f1 - f0) * (t - t0)) / (t1 - t0);
    }
  }
  return 0;
}

/* ------------------------------------------------------------------ */
/*  the plan of a roof                                                 */
/* ------------------------------------------------------------------ */

interface RoofPlan {
  hw: number;
  hd: number;
  /** distance of the eave from the ridge, in plan */
  ey: number;
  /** half width of the roof at the eave */
  eaveHalf: number;
  /** half length of the ridge */
  ridgeHalf: number;
  ridgeZ: number;
  eaveZ: number;
  /** how far the eave corners lift */
  lift: number;
  segX: number;
  segT: number;
  hip: boolean;
  /** z of the wall top — where the gable board closes */
  wallZ: number;
}

function makePlan(p: {
  hw: number;
  hd: number;
  over: number;
  ridgeZ: number;
  eaveZ: number;
  lift: number;
  segX: number;
  segT: number;
  hip: boolean;
  wallZ: number;
  ridgeHalf?: number;
}): RoofPlan {
  const ey = p.hd + p.over;
  return {
    ...p,
    ey,
    eaveHalf: p.hip ? p.hw + p.over : p.hw,
    ridgeHalf: p.ridgeHalf ?? (p.hip ? Math.max(0, p.hw - p.hd) : p.hw),
  };
}

/** a point on the roof surface: u across the width (-1..1), t ridge→eave */
function surfPoint(plan: RoofPlan, sign: 1 | -1, u: number, t: number, pr: Proj): Pt {
  const f = profF(t);
  const half = plan.ridgeHalf + (plan.eaveHalf - plan.ridgeHalf) * t;
  const z = plan.eaveZ + (plan.ridgeZ - plan.eaveZ) * f + plan.lift * u * u * t * t;
  return pr(u * half, sign * plan.ey * t, z);
}

/** a point on a hip end: v along the eave edge (-1..1), s ridge→eave */
function hipPoint(plan: RoofPlan, side: 1 | -1, v: number, s: number, pr: Proj): Pt {
  const f = profF(s);
  const x = side * (plan.ridgeHalf + (plan.eaveHalf - plan.ridgeHalf) * s);
  const z = plan.eaveZ + (plan.ridgeZ - plan.eaveZ) * f + plan.lift * v * v * s * s;
  return pr(x, v * plan.ey * s, z);
}

/* ------------------------------------------------------------------ */
/*  path helpers — one DOM node per surface                           */
/* ------------------------------------------------------------------ */

function quadPath(rows: Pt[][]): string {
  let d = '';
  for (let r = 0; r < rows.length - 1; r++) {
    const a = rows[r];
    const b = rows[r + 1];
    for (let i = 0; i < a.length - 1; i++) {
      d +=
        `M${a[i].x.toFixed(1)} ${a[i].y.toFixed(1)}` +
        `L${a[i + 1].x.toFixed(1)} ${a[i + 1].y.toFixed(1)}` +
        `L${b[i + 1].x.toFixed(1)} ${b[i + 1].y.toFixed(1)}` +
        `L${b[i].x.toFixed(1)} ${b[i].y.toFixed(1)}Z`;
    }
  }
  return d;
}

function linePath(pts: Pt[]): string {
  let d = '';
  for (let i = 0; i < pts.length; i++) {
    d += (i ? 'L' : 'M') + pts[i].x.toFixed(1) + ' ' + pts[i].y.toFixed(1);
  }
  return d;
}

/** a smooth curve through the eave points — the sori sweep */
function smoothPath(pts: Pt[]): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const q = pts[i];
    const cx = (p.x + q.x) / 2;
    const cy = (p.y + q.y) / 2;
    d += `Q${cx.toFixed(1)} ${cy.toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
  }
  return d;
}

/* ------------------------------------------------------------------ */
/*  components                                                         */
/* ------------------------------------------------------------------ */

/** the ridge: a raised capping tile running the length of the roof */
function RidgeCap({
  a,
  b,
  color,
  wide,
  rid,
}: {
  a: Pt;
  b: Pt;
  color: string;
  wide?: boolean;
  rid: string;
}) {
  const d = linePath([a, b]);
  return (
    <g key={rid}>
      <path d={d} fill="none" stroke={color} strokeWidth={wide ? 3.8 : 3.2} strokeLinecap="round" />
      {wide ? (
        <path
          d={d}
          fill="none"
          stroke={shade(color, 34)}
          strokeWidth={1.6}
          strokeLinecap="round"
          opacity={0.55}
          transform="translate(0,-1.1)"
        />
      ) : null}
    </g>
  );
}

/** onigawara — the small decorative tile that closes the end of a ridge.
 *  Both ends are drawn as one batch of paths so a roof pays for three
 *  nodes rather than a dozen. */
function Onigawara({ a, b, color, oid }: { a: Pt; b: Pt; color: string; oid: string }) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const crest: string[] = [];
  const base: string[] = [];
  const shine: string[] = [];
  const put = (out: string[], d: string) => out.push(d);
  for (const p of [a, b]) {
    const m = (lx: number, ly: number) => ({
      x: p.x + lx * ca - ly * sa,
      y: p.y + lx * sa + ly * ca,
    });
    const q = (lx: number, ly: number) => {
      const s = m(lx, ly);
      return `${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
    };
    put(
      crest,
      `M${q(-2.4, 0.4)}Q${q(-2.6, -1.8)} ${q(-1.1, -2.8)}Q${q(0, -3.8)} ${q(1.1, -2.8)}Q${q(2.6, -1.8)} ${q(2.4, 0.4)}Z`,
    );
    put(base, `M${q(-2.4, 0.4)}Q${q(0, 1.1)} ${q(2.4, 0.4)}L${q(2.2, 1.1)}Q${q(0, 1.7)} ${q(-2.2, 1.1)}Z`);
    put(shine, `M${q(-1, -2.5)}Q${q(0, -3.3)} ${q(1, -2.5)}`);
  }
  return (
    <g key={oid}>
      <path d={crest.join('')} fill={color} />
      <path d={base.join('')} fill={shade(color, -26)} />
      <path d={shine.join('')} fill="none" stroke={shade(color, 40)} strokeWidth={0.42} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/*  the roof                                                           */
/* ------------------------------------------------------------------ */

interface RoofOpts {
  b: BuildingSpec;
  detail: 0 | 1 | 2 | 3;
}

export function RoofView({ b, detail }: RoofOpts): ReactNode {
  const pr = projector(b);
  const hw = b.w / 2;
  const hd = b.d / 2;
  const thatch = b.roof === 'thatch';
  const color = b.roofColor;

  const segX = detail >= 3 ? 10 : detail >= 2 ? 8 : detail >= 1 ? 6 : 4;
  const segT = detail >= 3 ? 7 : detail >= 2 ? 6 : detail >= 1 ? 5 : 4;

  /* ---- the main roof ---- */
  /* the eaves must not swallow the building: a house only 8 units wide
     cannot carry a 4-unit overhang, or the roof reads as a hat brim */
  const over = Math.min(
    thatch ? b.overhang * 1.4 : b.overhang,
    hw * 0.3,
    hd * 0.3,
  );
  const ridgeZ = b.h + b.rise;
  const eaveDrop = Math.max(1.1, Math.min(b.rise * 0.11, 4.5));
  const eaveZ = b.h - eaveDrop;
  const lift = thatch
    ? Math.max(1.2, b.rise * 0.09 + over * 0.16)
    : Math.max(1.4, b.rise * 0.15 + over * 0.22);

  const main = makePlan({
    hw,
    hd,
    over,
    ridgeZ: b.roof === 'irimoya' ? b.h + b.rise * 0.55 : ridgeZ,
    eaveZ,
    lift,
    segX,
    segT,
    hip: b.roof === 'yosemune' || b.roof === 'irimoya',
    wallZ: b.h,
    /* an irimoya has short hips, so the upper gable can run nearly the
       full width of the building */
    ridgeHalf:
      b.roof === 'irimoya' ? Math.max(1, hw - hd * 0.55) : undefined,
  });

  const out: ReactNode[] = [];

  /* ---- the slopes ---- */
  const frontRows: Pt[][] = [];
  const backRows: Pt[][] = [];
  for (let j = 0; j <= segT; j++) {
    const t = j / segT;
    const fr: Pt[] = [];
    const br: Pt[] = [];
    for (let i = 0; i <= segX; i++) {
      const u = (i / segX) * 2 - 1;
      fr.push(surfPoint(main, 1, u, t, pr));
      br.push(surfPoint(main, -1, u, t, pr));
    }
    frontRows.push(fr);
    backRows.push(br);
  }

  const frontFill = shade(color, 13);
  const backFill = shade(color, -13);

  out.push(
    <path
      key={`${b.id}-rf`}
      d={quadPath(frontRows)}
      fill={frontFill}
      stroke="none"
      strokeLinejoin="round"
    />,
  );
  out.push(
    <path
      key={`${b.id}-rb`}
      d={quadPath(backRows)}
      fill={backFill}
      stroke="none"
      strokeLinejoin="round"
    />,
  );

  /* ---- hip ends ---- */
  if (main.hip && main.ridgeHalf > 0.5) {
    for (const side of [1, -1] as const) {
      const rows: Pt[][] = [];
      for (let j = 0; j <= segT; j++) {
        const s = j / segT;
        const row: Pt[] = [];
        for (let i = 0; i <= segX; i++) {
          const v = (i / segX) * 2 - 1;
          row.push(hipPoint(main, side, v, s, pr));
        }
        rows.push(row);
      }
      out.push(
        <path
          key={`${b.id}-h${side}`}
          d={quadPath(rows)}
          fill={side > 0 ? shade(color, 5) : shade(color, -7)}
          stroke="none"
        />,
      );
    }
  }

  /* ---- gable boards (kirizuma / thatch) ---- */
  if (!main.hip) {
    for (const side of [1, -1] as const) {
      const pts: Pt[] = [];
      const x = side * main.hw;
      for (let j = segT; j >= 0; j--) {
        const t = j / segT;
        const z = main.eaveZ + (main.ridgeZ - main.eaveZ) * profF(t) + main.lift * t * t;
        pts.push(pr(x, main.ey * t, z));
      }
      for (let j = 0; j <= segT; j++) {
        const t = j / segT;
        const z = main.eaveZ + (main.ridgeZ - main.eaveZ) * profF(t) + main.lift * t * t;
        pts.push(pr(x, -main.ey * t, z));
      }
      // close along the wall head
      pts.push(pr(x, -hd, main.wallZ));
      pts.push(pr(x, hd, main.wallZ));
      out.push(
        <polygon
          key={`${b.id}-g${side}`}
          points={polyPoints(pts)}
          fill={side > 0 ? shade(b.wallColor, -14) : shade(b.wallColor, -26)}
          stroke="none"
        />,
      );
    }
  }

  /* ---- the eave: a heavy tile edge with the corner sweep ---- */
  const frontEave = frontRows[segT];
  const backEave = backRows[segT];
  /* the tile course at the eave is heavy, but it has to stay in scale
     with the roof it belongs to */
  const eaveW = Math.max(
    1.1,
    Math.min(thatch ? 4.6 : 3, main.eaveHalf * (thatch ? 0.2 : 0.13)),
  );
  /* the front eave, the back eave and the two hip returns all share one
     tile colour, so they travel in a single path */
  const eaveParts: string[] = [smoothPath(frontEave), smoothPath(backEave)];
  if (main.hip && main.ridgeHalf > 0.5) {
    for (const side of [1, -1] as const) {
      const pts: Pt[] = [];
      for (let i = 0; i <= segX; i++) {
        const v = (i / segX) * 2 - 1;
        pts.push(hipPoint(main, side, v, 1, pr));
      }
      eaveParts.push(smoothPath(pts));
    }
  }
  out.push(
    <g key={`${b.id}-eave`} className="d1">
      <path
        d={eaveParts.join('')}
        fill="none"
        stroke={shade(color, -38)}
        strokeWidth={eaveW}
        strokeLinecap="round"
      />
      <path
        d={smoothPath(frontEave)}
        fill="none"
        stroke={shade(color, 26)}
        strokeWidth={eaveW * 0.3}
        strokeLinecap="round"
        opacity={0.7}
        transform="translate(0,1.1)"
      />
    </g>,
  );

  /* ---- the ridge ---- */
  if (main.ridgeHalf > 0.5) {
    const ra = pr(-main.ridgeHalf, 0, main.ridgeZ);
    const rb = pr(main.ridgeHalf, 0, main.ridgeZ);
    out.push(
      <g key={`${b.id}-ridge`} className="d1">
        <RidgeCap
          a={ra}
          b={rb}
          color={shade(color, -40)}
          wide={thatch}
          rid={`${b.id}-ridge`}
        />
      </g>,
    );
    if (detail >= 3 && !thatch && main.ridgeHalf > 3 && (b.roof === 'kirizuma' || b.roof === 'yosemune')) {
      out.push(
        <g key={`${b.id}-onig`} className="d3">
          <Onigawara a={ra} b={rb} color={shade(color, -52)} oid={`${b.id}-onig`} />
        </g>,
      );
    }
  }

  /* ---- tile ribs ---- */
  if (detail >= 2 && !thatch) {
    const ribW = Math.max(3, main.eaveHalf * 2);
    const nRibs = Math.max(3, Math.min(16, Math.round(ribW / 3.4)));
    const ribParts: string[] = [];
    for (let k = 0; k <= nRibs; k++) {
      const u = (k / nRibs) * 2 - 1;
      const pts: Pt[] = [];
      for (let j = 0; j <= segT; j++) {
        pts.push(surfPoint(main, 1, u, j / segT, pr));
      }
      ribParts.push(linePath(pts));
      const bpts: Pt[] = [];
      for (let j = 0; j <= segT; j++) {
        bpts.push(surfPoint(main, -1, u, j / segT, pr));
      }
      ribParts.push(linePath(bpts));
    }
    out.push(
      <path
        key={`${b.id}-ribs`}
        d={ribParts.join('')}
        fill="none"
        stroke={shade(color, 38)}
        strokeWidth={0.7}
        opacity={0.4}
        className="d2"
      />,
    );
    if (detail >= 3) {
      const fine: string[] = [];
      const nFine = Math.max(5, Math.min(26, Math.round(ribW / 1.7)));
      for (let k = 0; k <= nFine; k++) {
        const u = (k / nFine) * 2 - 1;
        const pts: Pt[] = [];
        for (let j = 0; j <= segT; j++) {
          pts.push(surfPoint(main, 1, u, j / segT, pr));
        }
        fine.push(linePath(pts));
      }
      out.push(
        <path
          key={`${b.id}-ribs3`}
          d={fine.join('')}
          fill="none"
          stroke={shade(color, 52)}
          strokeWidth={0.42}
          opacity={0.34}
          className="d3"
        />,
      );
    }
  }

  /* ---- thatch: a soft straw fringe along the eave ---- */
  if (thatch) {
    const fringe: string[] = [];
    for (let i = 0; i < frontEave.length - 1; i++) {
      const a = frontEave[i];
      const c = frontEave[i + 1];
      const mx = (a.x + c.x) / 2;
      const my = (a.y + c.y) / 2;
      fringe.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${mx.toFixed(1)} ${(my + 3).toFixed(1)}L${c.x.toFixed(1)} ${c.y.toFixed(1)}`);
    }
    out.push(
      <path
        key={`${b.id}-fringe`}
        d={fringe.join('')}
        fill="none"
        stroke={shade(color, -22)}
        strokeWidth={1.6}
        strokeLinejoin="round"
        opacity={0.85}
      />,
    );
  }

  /* ---- irimoya: a hipped lower roof carrying a gabled upper one ---- */
  if (b.roof === 'irimoya' && main.ridgeHalf > 1) {
    /* The upper gable emerges from the lower slope along the mokoshi
       line: its eaves sit exactly on the lower roof's surface, so the
       two roofs read as one mass rather than a box on a lid. */
    const upperHd = Math.max(4, hd * 0.4);
    const upperOver = 2.2;
    const upperEy = upperHd + upperOver;
    const tUp = Math.min(0.9, upperEy / main.ey);
    const slopeZ = main.eaveZ + (main.ridgeZ - main.eaveZ) * profF(tUp);
    const upper = makePlan({
      hw: main.ridgeHalf * 0.99,
      hd: upperHd,
      over: upperOver,
      ridgeZ: main.ridgeZ + b.rise * 0.42,
      eaveZ: slopeZ,
      lift: Math.max(0.8, b.rise * 0.05),
      segX: Math.max(4, segX - 1),
      segT,
      hip: false,
      wallZ: slopeZ,
    });

    const uFront: Pt[][] = [];
    const uBack: Pt[][] = [];
    for (let j = 0; j <= segT; j++) {
      const t = j / segT;
      const fr: Pt[] = [];
      const br: Pt[] = [];
      for (let i = 0; i <= upper.segX; i++) {
        const u = (i / upper.segX) * 2 - 1;
        fr.push(surfPoint(upper, 1, u, t, pr));
        br.push(surfPoint(upper, -1, u, t, pr));
      }
      uFront.push(fr);
      uBack.push(br);
    }
    out.push(
      <path
        key={`${b.id}-urf`}
        d={quadPath(uFront)}
        fill={shade(color, 9)}
        stroke="none"
      />,
    );
    out.push(
      <path
        key={`${b.id}-urb`}
        d={quadPath(uBack)}
        fill={shade(color, -18)}
        stroke="none"
      />,
    );

    /* the plastered gable board above each hip (破風) */
    for (const side of [1, -1] as const) {
      const pts: Pt[] = [];
      const x = side * upper.hw;
      for (let j = segT; j >= 0; j--) {
        const t = j / segT;
        const z = upper.eaveZ + (upper.ridgeZ - upper.eaveZ) * profF(t) + upper.lift * t * t;
        pts.push(pr(x, upper.ey * t, z));
      }
      for (let j = 0; j <= segT; j++) {
        const t = j / segT;
        const z = upper.eaveZ + (upper.ridgeZ - upper.eaveZ) * profF(t) + upper.lift * t * t;
        pts.push(pr(x, -upper.ey * t, z));
      }
      out.push(
        <polygon
          key={`${b.id}-ug${side}`}
          points={polyPoints(pts)}
          fill={side > 0 ? shade(b.wallColor, -22) : shade(b.wallColor, -34)}
          stroke="none"
        />,
      );
    }

    /* mokoshi — the dark tile trim where the upper roof meets the drum */
    out.push(
      <path
        key={`${b.id}-mokoshi`}
        d={smoothPath(uFront[segT])}
        fill="none"
        stroke={shade(color, -44)}
        strokeWidth={3}
        strokeLinecap="round"
      />,
    );

    /* upper eaves and ridge */
    out.push(
      <path
        key={`${b.id}-uef`}
        d={smoothPath(uFront[segT])}
        fill="none"
        stroke={shade(color, -34)}
        strokeWidth={2.2}
        strokeLinecap="round"
      />,
    );
    out.push(
      <path
        key={`${b.id}-ueb`}
        d={smoothPath(uBack[segT])}
        fill="none"
        stroke={shade(color, -46)}
        strokeWidth={2.2}
        strokeLinecap="round"
      />,
    );
    const ua = pr(-upper.ridgeHalf, 0, upper.ridgeZ);
    const ub = pr(upper.ridgeHalf, 0, upper.ridgeZ);
    out.push(<RidgeCap key={`${b.id}-uridge`} a={ua} b={ub} color={shade(color, -40)} rid={`${b.id}-uridge`} />);
    if (detail >= 3 && upper.ridgeHalf > 3) {
      out.push(
        <g key={`${b.id}-uonig`} className="d3">
          <Onigawara a={ua} b={ub} color={shade(color, -54)} oid={`${b.id}-uonig`} />
        </g>,
      );
    }
  }

  return <g key={`${b.id}-roof`}>{out}</g>;
}
