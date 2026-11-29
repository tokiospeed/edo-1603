/* ------------------------------------------------------------------
   EDO 1603 — landmarks: the wooden bridge, the canal, the temple
   precinct and the works in progress at the castle.
-------------------------------------------------------------------*/

import type { ReactNode } from 'react';
import { type Pt, offsetPolyline, polyPoints, project, seg } from './geometry';
import { DOSANBORI, NIHONBASHI_RIVER } from './layout';

const P = (x: number, y: number, z = 0) => project(x, y, z);

/* ------------------------------------------------------------------ */
/*  NIHONBASHI — a timber arch bridge raised in 1603                   */
/* ------------------------------------------------------------------ */

export function NihonbashiBridge({ detail }: { detail: number }): ReactNode {
  /* the bridge crosses the Nihonbashi at its eastern bend, running
     north–south; 1603 saw it rebuilt as a timber arch bridge */
  const ax = 250;
  const ySouth = 672;
  const yNorth = 424;
  const span = ySouth - yNorth;
  const halfW = 21;
  const arch = 14;
  const segs = detail >= 2 ? 28 : 14;
  const out: ReactNode[] = [];

  /* a true circular segment, so the roadway rises steeply at the abutments */
  const R = (span * span) / 4 / (2 * arch) + arch / 2;
  const zAt = (y: number) =>
    Math.sqrt(Math.max(0, R * R - (y - (ySouth + yNorth) / 2) ** 2)) -
    Math.sqrt(R * R - (span / 2) ** 2);

  const deck = (t: number) => {
    const y = ySouth + (yNorth - ySouth) * t;
    return { y, z: zAt(y) };
  };

  const DECK = '#8C7047';
  const DECK2 = '#9A7E52';
  const TIMBER = '#5B4930';
  const TIMBER_L = '#7A6440';

  /* ---- stone piers ---- */
  for (const t of [0.27, 0.73]) {
    const d = deck(t);
    const stone: ReactNode[] = [];
    for (let k = 0; k < 3; k++) {
      const w = 15 - k * 2.4;
      const z0 = k * 4.6;
      stone.push(
        <polygon
          key={k}
          points={polyPoints([
            P(ax - w, d.y, z0),
            P(ax + w, d.y, z0),
            P(ax + w, d.y, z0 + 4.8),
            P(ax - w, d.y, z0 + 4.8),
          ])}
          fill={k === 0 ? '#847F72' : '#928C7E'}
        />,
      );
    }
    out.push(<g key={`pier${t}`}>{stone}</g>);
  }

  /* ---- abutments ---- */
  for (const t of [0, 1]) {
    const d = deck(t);
    out.push(
      <polygon
        key={`abut${t}`}
        points={polyPoints([
          P(ax - halfW - 5, d.y, 0),
          P(ax + halfW + 5, d.y, 0),
          P(ax + halfW + 5, d.y, 5),
          P(ax - halfW - 5, d.y, 5),
        ])}
        fill="#8A8578"
      />,
    );
  }

  /* ---- the arched stringers under the roadway ---- */
  for (const side of [-1, 1]) {
    const pts: Pt[] = [];
    for (let i = 0; i <= segs; i++) {
      const d = deck(i / segs);
      pts.push(P(ax + side * (halfW - 3.5), d.y, Math.max(0.5, d.z - 6)));
    }
    out.push(
      <path
        key={`beam${side}`}
        d={pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')}
        fill="none"
        stroke={TIMBER}
        strokeWidth={4}
        strokeLinecap="round"
      />,
    );
    out.push(
      <path
        key={`beaml${side}`}
        d={pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')}
        fill="none"
        stroke={TIMBER_L}
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.7}
      />,
    );
  }

  /* ---- cross beams ---- */
  if (detail >= 1) {
    const beams: ReactNode[] = [];
    for (let i = 2; i < segs; i += 4) {
      const d = deck(i / segs);
      const a = P(ax - halfW + 2, d.y, d.z - 5);
      const b = P(ax + halfW - 2, d.y, d.z - 5);
      beams.push(
        <line
          key={i}
          x1={a.x}
          y1={a.y}
          x2={b.x}
          y2={b.y}
          stroke={TIMBER}
          strokeWidth={2.2}
          strokeLinecap="round"
        />,
      );
    }
    out.push(<g key={`crossbeams`}>{beams}</g>);
  }

  /* ---- the plank roadway ---- */
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const d0 = deck(t0);
    const d1 = deck(t1);
    out.push(
      <polygon
        key={`pl${i}`}
        points={polyPoints([
          P(ax - halfW, d0.y, d0.z),
          P(ax + halfW, d0.y, d0.z),
          P(ax + halfW, d1.y, d1.z),
          P(ax - halfW, d1.y, d1.z),
        ])}
        fill={i % 2 ? DECK : DECK2}
      />,
    );
  }
  /* plank seams */
  if (detail >= 2) {
    const seams: string[] = [];
    for (let i = 0; i <= segs; i++) {
      const d = deck(i / segs);
      const a = P(ax - halfW, d.y, d.z);
      const b = P(ax + halfW, d.y, d.z);
      seams.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
    }
    out.push(
      <path
        key="seams"
        d={seams.join('')}
        fill="none"
        stroke="#5E4B34"
        strokeWidth={0.55}
        opacity={0.65}
      />,
    );
  }
  /* the dark underside of the deck */
  out.push(
    <polygon
      key="deckface"
      points={polyPoints([
        P(ax - halfW, ySouth, 0),
        P(ax + halfW, ySouth, 0),
        ...[...Array(segs + 1)].map((_, i) => {
          const d = deck(i / segs);
          return P(ax + halfW, d.y, d.z);
        }),
        ...[...Array(segs + 1)].map((_, i) => {
          const d = deck((segs - i) / segs);
          return P(ax - halfW, d.y, d.z);
        }),
      ])}
      fill={TIMBER}
      opacity={0.95}
    />,
  );

  /* ---- railings ---- */
  const railT = detail >= 2 ? 3 : 6;
  for (const side of [-1, 1]) {
    const postParts: string[] = [];
    for (let i = 0; i <= segs; i += railT) {
      const d = deck(i / segs);
      postParts.push(seg(P(ax + side * halfW, d.y, d.z), P(ax + side * halfW, d.y, d.z + 9)));
    }
    out.push(
      <path
        key={`rail${side}`}
        d={postParts.join('')}
        fill="none"
        stroke={TIMBER}
        strokeWidth={2}
        strokeLinecap="round"
      />,
    );
    for (const hz of [8.4, 4.8]) {
      const pts: Pt[] = [];
      for (let i = 0; i <= segs; i++) {
        const d = deck(i / segs);
        pts.push(P(ax + side * halfW, d.y, d.z + hz));
      }
      out.push(
        <path
          key={`r${side}-${hz}`}
          d={pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')}
          fill="none"
          stroke={hz > 7 ? TIMBER : TIMBER_L}
          strokeWidth={hz > 7 ? 2.2 : 1.3}
          strokeLinecap="round"
        />,
      );
    }
  }

  /* ---- the four entrance posts ---- */
  const postParts: string[] = [];
  for (const t of [0, 1]) {
    const d = deck(t);
    for (const side of [-1, 1]) {
      postParts.push(seg(P(ax + side * (halfW + 1.5), d.y, 0), P(ax + side * (halfW + 1.5), d.y, 15)));
      const cap = P(ax + side * (halfW + 1.5), d.y, 16.4);
      out.push(<circle key={`cap${t}${side}`} cx={cap.x} cy={cap.y} r={2.4} fill="#4A3A28" />);
    }
  }
  out.push(
    <path
      key="entrance-posts"
      d={postParts.join('')}
      fill="none"
      stroke="#4A3A28"
      strokeWidth={3}
      strokeLinecap="round"
    />,
  );

  return <g key="nihonbashi-bridge">{out}</g>;
}

/* ------------------------------------------------------------------ */
/*  DŌSAN-BORI — revetments, landing stages, little crossings         */
/* ------------------------------------------------------------------ */

export function CanalWorks({ detail }: { detail: number }): ReactNode {
  const out: ReactNode[] = [];
  const half = 37;
  /* mitred offsets keep the walls dead straight through every bend */
  const banks: Record<'w' | 'e', Pt[]> = {
    w: offsetPolyline(DOSANBORI, half, -1),
    e: offsetPolyline(DOSANBORI, half, 1),
  };

  for (const side of ['w', 'e'] as const) {
    const b = banks[side];
    for (let i = 0; i < b.length - 1; i++) {
      const a = b[i];
      const c = b[i + 1];
      out.push(
        <polygon
          key={`wall${side}-${i}`}
          points={polyPoints([P(a.x, a.y, 0), P(c.x, c.y, 0), P(c.x, c.y, 10), P(a.x, a.y, 10)])}
          fill="#6B5537"
        />,
      );
      /* the capping rail */
      out.push(
        <polygon
          key={`cap${side}-${i}`}
          points={polyPoints([P(a.x, a.y, 10), P(c.x, c.y, 10), P(c.x, c.y, 12.4), P(a.x, a.y, 12.4)])}
          fill="#57462F"
        />,
      );
      /* vertical posts holding the revetment */
      if (detail >= 1) {
        const len = Math.hypot(c.x - a.x, c.y - a.y);
        const n = Math.max(1, Math.round(len / 15));
        const posts: ReactNode[] = [];
        for (let k = 0; k <= n; k++) {
          const t = k / n;
          const px = a.x + (c.x - a.x) * t;
          const py = a.y + (c.y - a.y) * t;
          const p0 = P(px, py, 0);
          const p1 = P(px, py, 12.4);
          posts.push(
            <line
              key={k}
              x1={p0.x}
              y1={p0.y}
              x2={p1.x}
              y2={p1.y}
              stroke="#4A3A28"
              strokeWidth={1.6}
            />,
          );
        }
        out.push(<g key={`posts${side}-${i}`}>{posts}</g>);
      }
    }
  }

  // landing stages
  [0.18, 0.46, 0.74].forEach((t, k) => {
    const idx = t * (DOSANBORI.length - 1);
    const i0 = Math.floor(idx);
    const f = idx - i0;
    const c0 = DOSANBORI[i0];
    const c1 = DOSANBORI[Math.min(DOSANBORI.length - 1, i0 + 1)];
    let dx = c1.x - c0.x;
    let dy = c1.y - c0.y;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const nx = -dy;
    const ny = dx;
    const cx = c0.x + (c1.x - c0.x) * f + nx * 44;
    const cy = c0.y + (c1.y - c0.y) * f + ny * 44;
    out.push(
      <g key={`dock${k}`}>
        <polygon
          points={polyPoints([
            P(cx - 18, cy - 9, 5),
            P(cx + 18, cy - 9, 5),
            P(cx + 18, cy + 9, 5),
            P(cx - 18, cy + 9, 5),
          ])}
          fill="#8A7049"
          stroke="#4E3E2A"
          strokeWidth={0.5}
        />
        {detail >= 2 && (
          <path
            className="d2"
            d={[-12, -6, 0, 6, 12].map((v) => seg(P(cx + v, cy - 9, 5), P(cx + v, cy + 9, 5))).join('')}
            fill="none"
            stroke="#5E4B34"
            strokeWidth={0.5}
          />
        )}
        <path
          d={[-16, 16].map((v) => seg(P(cx + v, cy + 8, 0), P(cx + v, cy + 8, 13))).join('')}
          fill="none"
          stroke="#4A3A28"
          strokeWidth={1.5}
        />
      </g>,
    );
  });

  // little plank crossings
  [0.3, 0.62].forEach((t, k) => {
    const idx = t * (DOSANBORI.length - 1);
    const i0 = Math.floor(idx);
    const f = idx - i0;
    const c0 = DOSANBORI[i0];
    const c1 = DOSANBORI[Math.min(DOSANBORI.length - 1, i0 + 1)];
    let dx = c1.x - c0.x;
    let dy = c1.y - c0.y;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const nx = -dy;
    const ny = dx;
    const cx = c0.x + (c1.x - c0.x) * f;
    const cy = c0.y + (c1.y - c0.y) * f;
    const w = 11;
    const ex = nx * (half + 16);
    const ey = ny * (half + 16);
    out.push(
      <g key={`cross${k}`}>
        <polygon
          points={polyPoints([
            P(cx - ex - dx * w, cy - ey - dy * w, 7),
            P(cx + ex - dx * w, cy + ey - dy * w, 7),
            P(cx + ex + dx * w, cy + ey + dy * w, 7),
            P(cx - ex + dx * w, cy - ey + dy * w, 7),
          ])}
          fill="#8A7049"
          stroke="#4E3E2A"
          strokeWidth={0.5}
        />
        <polygon
          points={polyPoints([
            P(cx - ex - dx * w, cy - ey - dy * w, 7),
            P(cx + ex - dx * w, cy + ey - dy * w, 7),
            P(cx + ex - dx * w, cy + ey - dy * w, 0),
            P(cx - ex - dx * w, cy - ey - dy * w, 0),
          ])}
          fill="#5E4B34"
        />
      </g>,
    );
  });

  return <g key="canal-works">{out}</g>;
}

/* ------------------------------------------------------------------ */
/*  SENSO-JI — temple precinct                                         */
/* ------------------------------------------------------------------ */

export function TemplePrecinct({ detail }: { detail: number }): ReactNode {
  const out: ReactNode[] = [];

  /* ---- five-storey pagoda ---- */
  const px = 1108;
  const py = -742;
  out.push(
    <g key="pagoda">
      <polygon
        points={polyPoints([
          P(px - 26, py - 26, 0),
          P(px + 26, py - 26, 0),
          P(px + 26, py + 26, 0),
          P(px - 26, py + 26, 0),
        ])}
        fill="#8A8578"
      />
      {Array.from({ length: 5 }).map((_, i) => {
        const z = 16 + i * 30;
        const half = 20 - i * 2.4;
        const roofHalf = half + 11;
        const roofPts: Pt[] = [
          P(px - roofHalf, py - roofHalf, z + 13),
          P(px + roofHalf, py - roofHalf, z + 13),
          P(px + roofHalf, py + roofHalf, z + 13),
          P(px - roofHalf, py + roofHalf, z + 13),
        ];
        const top = P(px, py, z + 27);
        // walls / columns
        const wall = [
          P(px - half, py - half, z),
          P(px + half, py - half, z),
          P(px + half, py + half, z),
          P(px - half, py + half, z),
        ];
        const wallTop = [
          P(px - half, py - half, z + 13),
          P(px + half, py - half, z + 13),
          P(px + half, py + half, z + 13),
          P(px - half, py + half, z + 13),
        ];
        return (
          <g key={i}>
            <polygon points={polyPoints(wall)} fill="#E7DDC9" />
            <polygon points={polyPoints(wallTop)} fill="#F0E9DC" />
            {detail >= 2 && (
              <g className="d2">
                {[-half, -half / 2, 0, half / 2, half].map((v, k) => (
                  <line
                    key={k}
                    x1={P(px + v, py + half, z).x}
                    y1={P(px + v, py + half, z).y}
                    x2={P(px + v, py + half, z + 13).x}
                    y2={P(px + v, py + half, z + 13).y}
                    stroke="#A74738"
                    strokeWidth={1.5}
                  />
                ))}
              </g>
            )}
            <polygon points={polyPoints(roofPts)} fill="#44494A" />
            <polygon
              points={polyPoints([
                P(px - roofHalf, py + roofHalf, z + 13),
                P(px + roofHalf, py + roofHalf, z + 13),
                top,
              ])}
              fill="#3A3F40"
            />
            <polygon
              points={polyPoints([
                P(px - roofHalf, py - roofHalf, z + 13),
                P(px + roofHalf, py - roofHalf, z + 13),
                top,
              ])}
              fill="#4C5152"
            />
            <polygon
              points={polyPoints([
                P(px + roofHalf, py - roofHalf, z + 13),
                P(px + roofHalf, py + roofHalf, z + 13),
                top,
              ])}
              fill="#565B5B"
            />
            <polygon
              points={polyPoints([
                P(px - roofHalf, py + roofHalf, z + 13),
                P(px - roofHalf, py - roofHalf, z + 13),
                top,
              ])}
              fill="#3E4344"
            />
            {/* eave flare */}
            <path
              d={`M ${P(px - roofHalf, py + roofHalf, z + 13).x} ${P(px - roofHalf, py + roofHalf, z + 13).y} L ${P(px - roofHalf - 4, py + roofHalf + 4, z + 15).x} ${P(px - roofHalf - 4, py + roofHalf + 4, z + 15).y}`}
              stroke="#2E3334"
              strokeWidth={1.4}
            />
            <path
              d={`M ${P(px + roofHalf, py + roofHalf, z + 13).x} ${P(px + roofHalf, py + roofHalf, z + 13).y} L ${P(px + roofHalf + 4, py + roofHalf + 4, z + 15).x} ${P(px + roofHalf + 4, py + roofHalf + 4, z + 15).y}`}
              stroke="#2E3334"
              strokeWidth={1.4}
            />
          </g>
        );
      })}
      {/* sorin finial */}
      {(() => {
        const c = P(px, py, 16 + 5 * 30 + 27);
        return (
          <g key="sorin">
            <line x1={c.x} y1={c.y} x2={c.x} y2={c.y - 26} stroke="#7E7348" strokeWidth={1.6} />
            {Array.from({ length: 5 }).map((_, i) => (
              <ellipse
                key={i}
                cx={c.x}
                cy={c.y - 5 - i * 4.4}
                rx={4 - i * 0.6}
                ry={1.3}
                fill="none"
                stroke="#9C9058"
                strokeWidth={1}
              />
            ))}
          </g>
        );
      })()}
    </g>,
  );

  /* ---- the great gate ---- */
  const gx = 930;
  const gy = -606;
  out.push(
    <g key="temple-gate">
      {/* lower body */}
      <polygon
        points={polyPoints([
          P(gx - 26, gy - 16, 0),
          P(gx + 26, gy - 16, 0),
          P(gx + 26, gy + 16, 0),
          P(gx - 26, gy + 16, 0),
        ])}
        fill="#A74738"
      />
      {detail >= 1 && (
        <g className="d1">
          {[-26, -13, 0, 13, 26].map((v, i) => (
            <line
              key={i}
              x1={P(gx + v, gy + 16, 0).x}
              y1={P(gx + v, gy + 16, 0).y}
              x2={P(gx + v, gy + 16, 32).x}
              y2={P(gx + v, gy + 16, 32).y}
              stroke="#8C3A2E"
              strokeWidth={2.2}
            />
          ))}
        </g>
      )}
      {/* upper storey */}
      <polygon
        points={polyPoints([
          P(gx - 19, gy - 12, 32),
          P(gx + 19, gy - 12, 32),
          P(gx + 19, gy + 12, 32),
          P(gx - 19, gy + 12, 32),
        ])}
        fill="#E7DDC9"
      />
      {/* lower roof */}
      {(() => {
        const z = 34;
        const h = 34;
        const top = P(gx, gy, z + 16);
        return (
          <g key="groof1">
            <polygon
              points={polyPoints([P(gx - h, gy - h * 0.7, z), P(gx + h, gy - h * 0.7, z), P(gx + h, gy + h * 0.7, z), P(gx - h, gy + h * 0.7, z)])}
              fill="#44494A"
            />
            <polygon points={polyPoints([P(gx - h, gy + h * 0.7, z), P(gx + h, gy + h * 0.7, z), top])} fill="#3A3F40" />
            <polygon points={polyPoints([P(gx + h, gy - h * 0.7, z), P(gx + h, gy + h * 0.7, z), top])} fill="#565B5B" />
            <polygon points={polyPoints([P(gx - h, gy - h * 0.7, z), P(gx + h, gy - h * 0.7, z), top])} fill="#4C5152" />
            <polygon points={polyPoints([P(gx - h, gy + h * 0.7, z), P(gx - h, gy - h * 0.7, z), top])} fill="#3E4344" />
          </g>
        );
      })()}
      {/* upper roof */}
      {(() => {
        const z = 64;
        const h = 25;
        const top = P(gx, gy, z + 14);
        return (
          <g key="groof2">
            <polygon
              points={polyPoints([P(gx - h, gy - h * 0.7, z), P(gx + h, gy - h * 0.7, z), P(gx + h, gy + h * 0.7, z), P(gx - h, gy + h * 0.7, z)])}
              fill="#44494A"
            />
            <polygon points={polyPoints([P(gx - h, gy + h * 0.7, z), P(gx + h, gy + h * 0.7, z), top])} fill="#3A3F40" />
            <polygon points={polyPoints([P(gx + h, gy - h * 0.7, z), P(gx + h, gy + h * 0.7, z), top])} fill="#565B5B" />
            <polygon points={polyPoints([P(gx - h, gy - h * 0.7, z), P(gx + h, gy - h * 0.7, z), top])} fill="#4C5152" />
            <polygon points={polyPoints([P(gx - h, gy + h * 0.7, z), P(gx - h, gy - h * 0.7, z), top])} fill="#3E4344" />
          </g>
        );
      })()}
      {/* great lantern */}
      {(() => {
        const c = P(gx, gy + 20, 30);
        return (
          <g key="lantern">
            <ellipse cx={c.x} cy={c.y} rx={7} ry={9} fill="#E3D3A8" stroke="#9C7A45" strokeWidth={0.8} />
            {detail >= 2 && (
              <g className="d2">
                {[-5, -2, 1, 4].map((v, i) => (
                  <line key={i} x1={c.x - 6.4} y1={c.y + v} x2={c.x + 6.4} y2={c.y + v} stroke="#A98A55" strokeWidth={0.5} />
                ))}
              </g>
            )}
            <line x1={c.x} y1={c.y - 9} x2={c.x} y2={c.y - 14} stroke="#5E4B34" strokeWidth={1} />
          </g>
        );
      })()}
    </g>,
  );

  /* ---- torii at the approach ---- */
  {(() => {
    const tx = 930;
    const ty = -540;
    const l = P(tx - 13, ty, 0);
    const r = P(tx + 13, ty, 0);
    const lt = P(tx - 12, ty, 34);
    const rt = P(tx + 12, ty, 34);
    const top1 = P(tx - 17, ty, 38);
    const top2 = P(tx + 17, ty, 38);
    return (
      <g key="torii">
        <line x1={l.x} y1={l.y} x2={lt.x} y2={lt.y} stroke="#A74738" strokeWidth={3.4} />
        <line x1={r.x} y1={r.y} x2={rt.x} y2={rt.y} stroke="#A74738" strokeWidth={3.4} />
        <line x1={top1.x} y1={top1.y} x2={top2.x} y2={top2.y} stroke="#A74738" strokeWidth={3.6} />
        <line
          x1={P(tx - 15, ty, 32).x}
          y1={P(tx - 15, ty, 32).y}
          x2={P(tx + 15, ty, 32).x}
          y2={P(tx + 15, ty, 32).y}
          stroke="#A74738"
          strokeWidth={2.4}
        />
      </g>
    );
  })()}

  /* ---- stone lanterns along the approach ---- */
  {[-80, -30, 20, 70].map((v, i) => {
    const lx = 900;
    const ly = -640 + v;
    const foot = P(lx, ly, 0);
    const mid = P(lx, ly, 12);
    const cap = P(lx, ly, 22);
    return (
      <g key={`sl${i}`}>
        <path d={`M ${foot.x} ${foot.y} L ${mid.x} ${mid.y}`} stroke="#8C897C" strokeWidth={3} />
        <ellipse cx={mid.x} cy={mid.y - 1} rx={4.4} ry={3} fill="#9A968A" />
        <path d={`M ${mid.x} ${mid.y - 3} L ${cap.x} ${cap.y}`} stroke="#8C897C" strokeWidth={2.4} />
        <path d={`M ${cap.x - 5.4} ${cap.y} q 5.4 -5.4 10.8 0 z`} fill="#7E7B70" />
      </g>
    );
  })}

  /* ---- temple bell in its belfry ---- */
  {(() => {
    const bx = 1012;
    const by = -902;
    const c = P(bx, by, 22);
    return (
      <g key="bell">
        <path d={`M ${P(bx - 14, by, 34).x} ${P(bx - 14, by, 34).y} L ${P(bx - 14, by, 0).x} ${P(bx - 14, by, 0).y}`} stroke="#6B5537" strokeWidth={2.6} />
        <path d={`M ${P(bx + 14, by, 34).x} ${P(bx + 14, by, 34).y} L ${P(bx + 14, by, 0).x} ${P(bx + 14, by, 0).y}`} stroke="#6B5537" strokeWidth={2.6} />
        <path d={`M ${c.x} ${c.y - 14} q 8 4 0 16 q -3 2 -1 4 l -8 1 l -8 -1 q 2 -2 -1 -4 q -8 -12 0 -16 z`} fill="#6E6242" stroke="#4A4229" strokeWidth={0.6} />
      </g>
    );
  })()}

  /* ---- incense burner before the hall ---- */
  {(() => {
    const bx = 985;
    const by = -722;
    const c = P(bx, by, 0);
    return (
      <g key="incense">
        <ellipse cx={c.x} cy={c.y} rx={5} ry={2.6} fill="#5E5A46" />
        <ellipse cx={c.x} cy={c.y - 5} rx={4.2} ry={2.2} fill="#6E6A54" />
        <path d={`M ${c.x} ${c.y - 7} L ${c.x} ${c.y - 2}`} stroke="#5E5A46" strokeWidth={1.2} />
      </g>
    );
  })()}

  return <g key="temple-precinct">{out}</g>;
}

/* ------------------------------------------------------------------ */
/*  Castle works — timber yards, stone piles                          */
/* ------------------------------------------------------------------ */

export function CastleWorks({ detail }: { detail: number }): ReactNode {
  const out: ReactNode[] = [];

  // stacked timber
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 7; col++) {
      const bx = -660 + col * 9.5;
      const by = -660 + row * 9;
      const lvl = (row + col) % 3;
      const len = 46 - lvl * 4;
      const p0 = P(bx, by, 2 + lvl * 4.4);
      const p1 = P(bx + len, by, 2 + lvl * 4.4);
      out.push(
        <g key={`t${row}-${col}`}>
          <line
            x1={p0.x}
            y1={p0.y}
            x2={p1.x}
            y2={p1.y}
            stroke={lvl % 2 ? '#7B6543' : '#8E7049'}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <line
            x1={p0.x}
            y1={p0.y - 1.4}
            x2={p1.x}
            y2={p1.y - 1.4}
            stroke="#A78A5C"
            strokeWidth={1.2}
            opacity={0.7}
          />
        </g>,
      );
    }
  }
  // stone piles
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = 8 + (i % 4) * 4;
    const sx = -420 + Math.cos(a) * r;
    const sy = -640 + Math.sin(a) * r;
    const p = P(sx, sy, 2.6);
    out.push(
      <ellipse
        key={`s${i}`}
        cx={p.x}
        cy={p.y}
        rx={3.6 + (i % 3)}
        ry={2 + (i % 2)}
        fill="#8C897C"
        stroke="#6F6C61"
        strokeWidth={0.4}
      />,
    );
  }
  // rope coils & buckets
  if (detail >= 2) {
    for (let i = 0; i < 8; i++) {
      const bx = -520 + (i % 4) * 13;
      const by = -600 + Math.floor(i / 4) * 13;
      const p = P(bx, by, 0);
      out.push(
        <g key={`b${i}`} className="d2">
          <ellipse cx={p.x} cy={p.y} rx={3.4} ry={2.1} fill="#7B6543" />
          <ellipse cx={p.x} cy={p.y - 1.2} rx={2.6} ry={1.5} fill="#5E4B34" />
        </g>,
      );
    }
  }

  /* ---- the working middle of the bailey: spoil heaps, a well and
         stacked sacks of earth ---- */
  const mounds: Array<[number, number, number]> = [
    [-150, -540, 15],
    [-84, -500, 11],
    [-216, -596, 13],
    [22, -560, 9],
  ];
  for (let i = 0; i < mounds.length; i++) {
    const [mx, my, mr] = mounds[i];
    const base = P(mx, my, 0);
    const top = P(mx, my, mr * 0.62);
    out.push(
      <g key={`mound${i}`}>
        <path
          d={`M ${base.x - mr} ${base.y} Q ${top.x} ${top.y - mr * 0.5} ${base.x + mr} ${base.y} Q ${base.x} ${base.y + mr * 0.55} ${base.x - mr} ${base.y} Z`}
          fill="#95805E"
          stroke="#746046"
          strokeWidth={0.6}
        />
        <path
          d={`M ${base.x - mr * 0.55} ${base.y - mr * 0.2} Q ${top.x} ${top.y - mr * 0.4} ${base.x + mr * 0.3} ${base.y - mr * 0.12}`}
          fill="none"
          stroke="#A99170"
          strokeWidth={1.4}
          opacity={0.7}
        />
      </g>,
    );
  }

  /* the well: a stone kerb with a windlass */
  {
    const wp = P(-108, -392, 0);
    const top = P(-108, -392, 9);
    out.push(
      <g key="castle-well">
        <ellipse cx={wp.x} cy={wp.y} rx={8} ry={4.4} fill="#6F6C61" />
        <ellipse cx={wp.x} cy={wp.y - 0.8} rx={6} ry={3.2} fill="#4A4A44" />
        <path
          d={`M ${wp.x - 7} ${wp.y} L ${top.x - 7} ${top.y} M ${wp.x + 7} ${wp.y} L ${top.x + 7} ${top.y}`}
          stroke="#6D5334"
          strokeWidth={1.8}
        />
        <path
          d={`M ${top.x - 9} ${top.y} L ${top.x + 9} ${top.y}`}
          stroke="#7B6543"
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </g>,
    );
  }

  /* sacks of earth, ready to be carried to the bank */
  if (detail >= 2) {
    for (let i = 0; i < 7; i++) {
      const sx = -300 + (i % 4) * 12;
      const sy = -640 + Math.floor(i / 4) * 11;
      const p = P(sx, sy, 4);
      out.push(
        <g key={`sack${i}`} className="d2">
          <ellipse cx={p.x} cy={p.y} rx={5} ry={3.2} fill="#A08B62" stroke="#776346" strokeWidth={0.5} />
          <ellipse cx={p.x} cy={p.y - 2.4} rx={2.6} ry={1.6} fill="#B49C70" />
        </g>,
      );
    }
  }

  return <g key="castle-works">{out}</g>;
}

/* ------------------------------------------------------------------ */
/*  Small wayside shrines & tea pavilions                             */
/* ------------------------------------------------------------------ */

export function WaysideShrine({
  x,
  y,
  rot = 0,
  scale = 1,
}: {
  x: number;
  y: number;
  rot?: number;
  scale?: number;
}): ReactNode {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const at = (lx: number, ly: number, z = 0) => P(x + lx * c - ly * s, y + lx * s + ly * c, z);
  const out: ReactNode[] = [];
  // torii
  const l = at(-9 * scale, 0);
  const r = at(9 * scale, 0);
  const lt = at(-8.4 * scale, 0, 24 * scale);
  const rt = at(8.4 * scale, 0, 24 * scale);
  const t1 = at(-12 * scale, 0, 27 * scale);
  const t2 = at(12 * scale, 0, 27 * scale);
  out.push(
    <g key="torii">
      <line x1={l.x} y1={l.y} x2={lt.x} y2={lt.y} stroke="#A74738" strokeWidth={2.2 * scale} />
      <line x1={r.x} y1={r.y} x2={rt.x} y2={rt.y} stroke="#A74738" strokeWidth={2.2 * scale} />
      <line x1={t1.x} y1={t1.y} x2={t2.x} y2={t2.y} stroke="#A74738" strokeWidth={2.4 * scale} />
    </g>,
  );
  // tiny shrine box
  const hw = 7 * scale;
  const hd = 5.5 * scale;
  const base = [
    at(-hw, -hd, 0),
    at(hw, -hd, 0),
    at(hw, hd, 0),
    at(-hw, hd, 0),
  ];
  const top = [
    at(-hw, -hd, 13 * scale),
    at(hw, -hd, 13 * scale),
    at(hw, hd, 13 * scale),
    at(-hw, hd, 13 * scale),
  ];
  const apex = at(0, 0, 22 * scale);
  out.push(
    <g key="box">
      <polygon points={polyPoints(base)} fill="#B9A87C" />
      <polygon points={polyPoints(top)} fill="#D8CBAE" />
      <polygon points={polyPoints([at(-hw - 2, hd, 13 * scale), at(hw + 2, hd, 13 * scale), apex])} fill="#44494A" />
      <polygon points={polyPoints([at(hw + 2, -hd, 13 * scale), at(hw + 2, hd, 13 * scale), apex])} fill="#565B5B" />
      <polygon points={polyPoints([at(-hw - 2, -hd, 13 * scale), at(hw + 2, -hd, 13 * scale), apex])} fill="#4C5152" />
    </g>,
  );
  return <g key={`shrine-${x}-${y}`}>{out}</g>;
}

export function TeaPavilion({
  x,
  y,
  rot = 0,
  scale = 1,
}: {
  x: number;
  y: number;
  rot?: number;
  scale?: number;
}): ReactNode {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const at = (lx: number, ly: number, z = 0) => P(x + lx * c - ly * s, y + lx * s + ly * c, z);
  const hw = 10 * scale;
  const hd = 7 * scale;
  const out: ReactNode[] = [];
  out.push(
    <polygon
      key="deck"
      points={polyPoints([at(-hw, -hd, 0), at(hw, -hd, 0), at(hw, hd, 0), at(-hw, hd, 0)])}
      fill="#8A7049"
    />,
  );
  for (const [lx, ly] of [
    [-hw + 1.5, hd - 1.5],
    [hw - 1.5, hd - 1.5],
  ] as const) {
    const p = at(lx, ly, 0);
    const q = at(lx, ly, 15 * scale);
    out.push(<line key={`${lx}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#6B5537" strokeWidth={1.6 * scale} />);
  }
  const apex = at(0, 0, 26 * scale);
  out.push(
    <g key="roof">
      <polygon
        key="r1"
        points={polyPoints([at(-hw - 3, hd + 2, 15 * scale), at(hw + 3, hd + 2, 15 * scale), apex])}
        fill="#44494A"
      />
      <polygon
        key="r2"
        points={polyPoints([at(hw + 3, -hd - 2, 15 * scale), at(hw + 3, hd + 2, 15 * scale), apex])}
        fill="#565B5B"
      />
      <polygon
        key="r3"
        points={polyPoints([at(-hw - 3, -hd - 2, 15 * scale), at(hw + 3, -hd - 2, 15 * scale), apex])}
        fill="#4C5152"
      />
    </g>,
  );
  return <g key={`tea-${x}-${y}`}>{out}</g>;
}

export { NIHONBASHI_RIVER };
