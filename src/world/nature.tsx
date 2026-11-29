/* ------------------------------------------------------------------
   EDO 1603 — vegetation and garden elements
-------------------------------------------------------------------*/

import type { ReactNode } from 'react';
import { type Pt, project, seg } from './geometry';
import type { TreeSpec } from './types';

const P = (x: number, y: number, z = 0) => project(x, y, z);

/* ------------------------------------------------------------------ */
/*  painted foliage                                                    */
/* ------------------------------------------------------------------ */

/** a stable pseudo-random number in [0,1) from a string and an index */
function hash(s: string, i = 0): number {
  let h = 2166136261 ^ i;
  for (let k = 0; k < s.length; k++) {
    h ^= s.charCodeAt(k);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/** an irregular ring of points — a hand-drawn canopy rather than a disc */
function canopyPts(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  z: number,
  seed: string,
  lobes: number,
  wobble: number,
): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const k = 1 + (hash(seed, i) - 0.5) * 2 * wobble;
    pts.push(P(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, z));
  }
  return pts;
}

/** close a ring with smooth quadratic curves */
function smoothClosed(pts: Pt[]): string {
  const n = pts.length;
  if (n < 3) return '';
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const mx = (p.x + q.x) / 2;
    const my = (p.y + q.y) / 2;
    d +=
      i === 0
        ? `M${mx.toFixed(1)} ${my.toFixed(1)}`
        : `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return `${d}Z`;
}

export function TreeView({ t }: { t: TreeSpec }): ReactNode {
  const s = t.scale;
  const r = t.rot;
  const lean = Math.sin(r) * 3 * s;
  const lean2 = Math.cos(r) * 3 * s;

  if (t.kind === 'bamboo') {
    const n = t.count ?? 6;
    const out: ReactNode[] = [];
    const stalks: string[] = [];
    const nodes: string[] = [];
    const leaves: string[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r;
      const rad = 3.4 * s * (0.4 + (i % 3) * 0.25);
      const bx = t.x + Math.cos(a) * rad;
      const by = t.y + Math.sin(a) * rad;
      const h = (34 + ((i * 13) % 26)) * s;
      const top = P(bx + lean * 0.4, by + lean2 * 0.4, h);
      const bot = P(bx, by, 0);
      stalks.push(seg(bot, top));
      for (let k = 1; k <= 4; k++) {
        const z = (h * k) / 5;
        const p = P(bx + lean * 0.4 * (k / 5), by + lean2 * 0.4 * (k / 5), z);
        nodes.push(seg({ x: p.x - 1.4 * s, y: p.y }, { x: p.x + 1.4 * s, y: p.y }));
      }
      for (let k = 0; k < 3; k++) {
        const z = h * (0.66 + k * 0.13);
        const dir = k % 2 === 0 ? 1 : -1;
        const p = P(bx + lean * 0.4, by + lean2 * 0.4, z);
        const lx = p.x + dir * (4 + k * 2.4) * s;
        const ly = p.y - 2.4 * s;
        leaves.push(`M ${p.x} ${p.y} Q ${(p.x + lx) / 2} ${p.y - 4 * s} ${lx} ${ly}`);
      }
    }
    out.push(
      <path
        key="stalks"
        d={stalks.join('')}
        fill="none"
        stroke="var(--bamboo)"
        strokeWidth={1.5 * s}
        opacity={0.95}
      />,
    );
    out.push(
      <path
        key="nodes"
        d={nodes.join('')}
        fill="none"
        stroke="var(--bamboo-dark)"
        strokeWidth={0.55 * s}
        opacity={0.8}
      />,
    );
    out.push(
      <path
        key="leaves"
        d={leaves.join('')}
        fill="none"
        stroke="var(--bamboo-leaf)"
        strokeWidth={1.3 * s}
        strokeLinecap="round"
        opacity={0.9}
      />,
    );
    return <g key={t.id}>{out}</g>;
  }

  if (t.kind === 'reed') {
    const out: ReactNode[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r;
      const rad = 2.6 * s;
      const bx = t.x + Math.cos(a) * rad;
      const by = t.y + Math.sin(a) * rad;
      const h = (13 + ((i * 7) % 9)) * s;
      const bot = P(bx, by, 0);
      const top = P(bx + Math.cos(a) * 2.4 * s, by + Math.sin(a) * 2.4 * s, h);
      out.push(
        <path
          key={i}
          d={`M ${bot.x} ${bot.y} Q ${(bot.x + top.x) / 2} ${(bot.y + top.y) / 2 - 1} ${top.x} ${top.y}`}
          fill="none"
          stroke="var(--reed)"
          strokeWidth={0.9 * s}
          strokeLinecap="round"
          opacity={0.9}
        />,
      );
    }
    return <g key={t.id}>{out}</g>;
  }

  if (t.kind === 'pine') {
    /* a black pine: a leaning trunk under a few flat, ragged plates */
    const h = 40 * s;
    const seed = t.id;
    const out: ReactNode[] = [];
    const bot = P(t.x, t.y, 0);
    const mid = P(t.x + lean * 0.35, t.y + lean2 * 0.35, h * 0.45);
    const top = P(t.x + lean, t.y + lean2, h);
    out.push(
      <path
        key="trunk"
        d={`M${bot.x.toFixed(1)} ${bot.y.toFixed(1)}Q${mid.x.toFixed(1)} ${mid.y.toFixed(1)} ${top.x.toFixed(1)} ${top.y.toFixed(1)}`}
        fill="none"
        stroke="var(--bark)"
        strokeWidth={2.6 * s}
        strokeLinecap="round"
      />,
    );
    /* a couple of bare branches reaching out under the plates */
    for (let i = 0; i < 3; i++) {
      const z = h * (0.4 + i * 0.15);
      const p = P(t.x + lean * 0.5, t.y + lean2 * 0.5, z);
      const dir = i % 2 ? 1 : -1;
      const q = P(t.x + lean * 0.5 + dir * 9 * s, t.y + lean2 * 0.5 + dir * 4 * s, z - 2.4 * s);
      out.push(
        <path
          key={`br${i}`}
          d={`M${p.x.toFixed(1)} ${p.y.toFixed(1)}Q${((p.x + q.x) / 2).toFixed(1)} ${(p.y - 1.5 * s).toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`}
          fill="none"
          stroke="var(--bark)"
          strokeWidth={1.5 * s}
          strokeLinecap="round"
        />,
      );
    }
    /* the plates */
    const plates: Array<[number, number, number]> = [
      [0.5, 15.5, 5.6],
      [0.66, 13.6, 5.1],
      [0.82, 10.8, 4.5],
      [0.95, 6.8, 3.4],
    ];
    plates.forEach(([oz, rx, ry], i) => {
      const cxp = t.x + lean * oz + (i % 2 ? 1.6 : -1.4) * s;
      const cyp = t.y + lean2 * oz;
      const dark = canopyPts(cxp, cyp, rx * s, ry * s, h * oz, `${seed}-p${i}`, 13, 0.24);
      out.push(<path key={`pd${i}`} d={smoothClosed(dark)} className="tree-pine-dark" />);
      const lit = canopyPts(
        cxp - rx * 0.18 * s,
        cyp - ry * 0.2 * s,
        rx * 0.62 * s,
        ry * 0.66 * s,
        h * oz + 0.5,
        `${seed}-l${i}`,
        11,
        0.28,
      );
      out.push(<path key={`pl${i}`} d={smoothClosed(lit)} className="tree-pine" opacity={0.95} />);
    });
    /* needle clusters breaking the outline of the upper plates */
    const needles: string[] = [];
    for (let i = 2; i < 4; i++) {
      const [oz, rx, ry] = plates[i];
      const cxp = t.x + lean * oz + (i % 2 ? 1.6 : -1.4) * s;
      const cyp = t.y + lean2 * oz;
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2 + hash(seed, k) * 1.4;
        const kk = 1 + (hash(`${seed}n`, k) - 0.5) * 0.4;
        const p = P(cxp + Math.cos(a) * rx * s * kk, cyp + Math.sin(a) * ry * s * kk, h * oz);
        const q = P(
          cxp + Math.cos(a) * (rx * 1.22) * s,
          cyp + Math.sin(a) * (ry * 1.3) * s,
          h * oz - 1.6 * s,
        );
        needles.push(seg(p, q));
      }
    }
    out.push(
      <path
        key="needles"
        d={needles.join('')}
        fill="none"
        stroke="var(--tree-broad-dark)"
        strokeWidth={0.8 * s}
        strokeLinecap="round"
        opacity={0.75}
      />,
    );
    return <g key={t.id}>{out}</g>;
  }

  if (t.kind === 'willow') {
    const h = 36 * s;
    const bot = P(t.x, t.y, 0);
    const top = P(t.x + lean, t.y + lean2, h);
    const out: ReactNode[] = [];
    out.push(
      <path
        d={`M ${bot.x} ${bot.y} Q ${top.x} ${top.y - 2} ${top.x} ${top.y}`}
        fill="none"
        stroke="var(--bark)"
        strokeWidth={2 * s}
      />,
    );
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r;
      const p = P(t.x + lean + Math.cos(a) * 7 * s, t.y + lean2 + Math.sin(a) * 7 * s, h * 0.92);
      const q = P(t.x + lean + Math.cos(a) * 10 * s, t.y + lean2 + Math.sin(a) * 10 * s, h * 0.4);
      out.push(
        <path
          key={i}
          d={`M ${p.x} ${p.y} Q ${(p.x + q.x) / 2} ${p.y + 4 * s} ${q.x} ${q.y}`}
          fill="none"
          stroke="var(--tree-broad)"
          strokeWidth={1.5 * s}
          strokeLinecap="round"
          opacity={0.92}
        />,
      );
    }
    return <g key={t.id}>{out}</g>;
  }

  /* broadleaf / maple / blossom */
  const h = 27 * s;
  const seed = t.id;
  const cls =
    t.kind === 'maple' ? 'tree-maple' : t.kind === 'blossom' ? 'tree-blossom' : 'tree-broad';
  const darkCls =
    t.kind === 'maple' ? 'tree-maple-dark' : t.kind === 'blossom' ? 'tree-blossom-dark' : 'tree-broad-dark';
  const out: ReactNode[] = [];

  /* the trunk and the first limbs */
  const bot = P(t.x, t.y, 0);
  const fork = P(t.x + lean * 0.25, t.y + lean2 * 0.25, h * 0.52);
  out.push(
    <path
      key="trunk"
      d={`M${bot.x.toFixed(1)} ${bot.y.toFixed(1)}Q${((bot.x + fork.x) / 2).toFixed(1)} ${(bot.y - 2 * s).toFixed(1)} ${fork.x.toFixed(1)} ${fork.y.toFixed(1)}`}
      fill="none"
      stroke="var(--bark)"
      strokeWidth={2.2 * s}
      strokeLinecap="round"
    />,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + r;
    const p = P(t.x + lean * 0.3 + Math.cos(a) * 6 * s, t.y + lean2 * 0.3 + Math.sin(a) * 6 * s, h * 0.66);
    const q = P(t.x + lean * 0.5 + Math.cos(a) * 10 * s, t.y + lean2 * 0.5 + Math.sin(a) * 10 * s, h * 0.82);
    out.push(
      <path
        key={`limb${i}`}
        d={`M${fork.x.toFixed(1)} ${fork.y.toFixed(1)}Q${((fork.x + p.x) / 2).toFixed(1)} ${((fork.y + p.y) / 2 - 1).toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`}
        fill="none"
        stroke="var(--bark)"
        strokeWidth={1.4 * s}
        strokeLinecap="round"
      />,
    );
    void q;
  }

  /* the canopy: three overlapping irregular masses */
  const masses: Array<[number, number, number, number]> = [
    [-0.55, 0.84, 11.5, 7.6],
    [0.62, 0.82, 10.4, 7.0],
    [0.04, 1.0, 9.6, 6.6],
  ];
  masses.forEach(([ox, oz, rx, ry], i) => {
    const cxp = t.x + lean * ox;
    const cyp = t.y + lean2 * ox;
    const dark = canopyPts(cxp, cyp, rx * s, ry * s, h * oz, `${seed}-d${i}`, 13, 0.26);
    out.push(<path key={`cd${i}`} d={smoothClosed(dark)} className={darkCls} />);
  });
  /* the sunlit crown */
  const crown = canopyPts(
    t.x + lean * 0.06 - 2.4 * s,
    t.y + lean2 * 0.06 - 1.4 * s,
    7.4 * s,
    5.2 * s,
    h * 1.04,
    `${seed}-c`,
    12,
    0.3,
  );
  out.push(<path key="crown" d={smoothClosed(crown)} className={cls} opacity={0.95} />);

  /* the limbs showing through the leaves — this is what stops a
     painted canopy from reading as a flat blob of green */
  const limbs: string[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r * 1.7;
    const p0 = P(t.x + lean * 0.22, t.y + lean2 * 0.22, h * 0.5);
    const p1 = P(
      t.x + lean * 0.4 + Math.cos(a) * 5.5 * s,
      t.y + lean2 * 0.4 + Math.sin(a) * 4 * s,
      h * 0.74,
    );
    const p2 = P(
      t.x + lean * 0.55 + Math.cos(a) * 10.5 * s,
      t.y + lean2 * 0.55 + Math.sin(a) * 7.5 * s,
      h * 0.9,
    );
    limbs.push(
      `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}Q${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    );
  }
  out.push(
    <path
      key="limbs-in"
      d={limbs.join('')}
      fill="none"
      stroke="var(--bark)"
      strokeWidth={1.1 * s}
      strokeLinecap="round"
      opacity={0.5}
    />,
  );

  /* a few leaf clusters breaking the outline */
  const leaves: string[] = [];
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2 + hash(seed, k) * 1.6;
    const mass = masses[k % masses.length];
    const kk = 1 + (hash(`${seed}e`, k) - 0.5) * 0.5;
    const p = P(
      t.x + lean * mass[0] + Math.cos(a) * mass[2] * s * kk,
      t.y + lean2 * mass[0] + Math.sin(a) * mass[3] * s * kk,
      h * mass[1],
    );
    const q = P(
      t.x + lean * mass[0] + Math.cos(a) * mass[2] * 1.16 * s,
      t.y + lean2 * mass[0] + Math.sin(a) * mass[3] * 1.2 * s,
      h * mass[1] - 1.4 * s,
    );
    leaves.push(seg(p, q));
  }
  out.push(
    <path
      key="leaves"
      d={leaves.join('')}
      fill="none"
      stroke={darkCls === 'tree-broad-dark' ? 'var(--tree-broad-dark)' : `var(${darkCls})`}
      strokeWidth={0.9 * s}
      strokeLinecap="round"
      opacity={0.6}
    />,
  );

  return <g key={t.id}>{out}</g>;
}

/* ------------------------------------------------------------------ */
/*  garden furniture                                                   */
/* ------------------------------------------------------------------ */

export function GardenView({
  x,
  y,
  rot = 0,
  scale = 1,
  pond = true,
  detail = 2,
}: {
  x: number;
  y: number;
  rot?: number;
  scale?: number;
  pond?: boolean;
  detail?: number;
}): ReactNode {
  const out: ReactNode[] = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const at = (lx: number, ly: number, z = 0) => P(x + lx * c - ly * s, y + lx * s + ly * c, z);

  if (pond) {
    const pts: Pt[] = [];
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = 13 * scale * (0.75 + Math.sin(a * 3 + 1.2) * 0.2 + Math.cos(a * 2) * 0.12);
      pts.push(at(Math.cos(a) * rr, Math.sin(a) * rr * 0.62));
    }
    out.push(
      <g key="pond">
        <polygon points={polyPts(pts)} className="garden-pond" />
        <polygon points={polyPts(pts)} className="garden-pond-edge" fill="none" strokeWidth={0.7} />
      </g>,
    );
    // stepping stones
    for (let i = 0; i < 4; i++) {
      const p = at(-16 * scale + i * 5 * scale, -4 * scale + i * 2.4 * scale);
      out.push(<ellipse key={`st${i}`} cx={p.x} cy={p.y} rx={2.1 * scale} ry={1.3 * scale} className="garden-stone" />);
    }
  }
  // water basin (tsukubai)
  const basin = at(8 * scale, -6 * scale);
  out.push(
    <g key="basin">
      <ellipse cx={basin.x} cy={basin.y} rx={2.4 * scale} ry={1.5 * scale} className="garden-stone" />
      <ellipse cx={basin.x} cy={basin.y - 0.5 * scale} rx={1.4 * scale} ry={0.8 * scale} className="garden-water" />
    </g>,
  );
  // stone lantern (tōrō): squat, dark, unmistakably a lantern
  const lx = 12 * scale;
  const ly = 8 * scale;
  const foot = at(lx, ly);
  const mid = at(lx, ly, 7 * scale);
  const cap = at(lx, ly, 13 * scale);
  if (detail >= 2) {
    const boxW = 3.1 * scale;
    const boxTop = at(lx, ly, 10.4 * scale);
    const boxBot = at(lx, ly, 6.2 * scale);
    const roofL = at(lx - 5.2 * scale, ly);
    const roofR = at(lx + 5.2 * scale, ly);
    out.push(
      <g key="lantern">
        <ellipse cx={foot.x} cy={foot.y} rx={3.4 * scale} ry={1.9 * scale} fill="#6C6960" />
        <path
          d={`M ${foot.x} ${foot.y} L ${mid.x} ${mid.y}`}
          stroke="#79766B"
          strokeWidth={2.4 * scale}
          strokeLinecap="round"
        />
        <polygon
          points={polyPts([
            { x: boxBot.x - boxW, y: boxBot.y },
            { x: boxBot.x + boxW, y: boxBot.y },
            { x: boxTop.x + boxW, y: boxTop.y },
            { x: boxTop.x - boxW, y: boxTop.y },
          ])}
          fill="#9A9686"
          stroke="#625F57"
          strokeWidth={0.6 * scale}
        />
        <path
          d={`M ${roofL.x} ${roofL.y} Q ${cap.x} ${cap.y - 4.6 * scale} ${roofR.x} ${roofR.y} Z`}
          fill="#625F57"
        />
      </g>,
    );
  }
  return <g key={`garden-${x}-${y}`}>{out}</g>;
}

export function polyPts(pts: Pt[]): string {
  let s = '';
  for (let i = 0; i < pts.length; i++) s += (i ? ' ' : '') + pts[i].x.toFixed(1) + ',' + pts[i].y.toFixed(1);
  return s;
}

/* ------------------------------------------------------------------ */
/*  bamboo fence                                                       */
/* ------------------------------------------------------------------ */

export function FenceView({
  pts,
  height = 8,
}: {
  pts: Pt[];
  height?: number;
}): ReactNode {
  const parts: string[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(2, Math.round(len / 7));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      parts.push(seg(P(x, y, 0), P(x, y, height)));
    }
    // horizontal rails
    for (const hz of [height * 0.85, height * 0.42]) {
      parts.push(seg(P(a.x, a.y, hz), P(b.x, b.y, hz)));
    }
  }
  return (
    <path
      d={parts.join('')}
      fill="none"
      stroke="var(--bamboo-dark)"
      strokeWidth={1.1}
    />
  );
}
