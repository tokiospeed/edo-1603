/* ------------------------------------------------------------------
   EDO 1603 — world interface
   A restrained historical-atlas overlay: parchment, ink and a single
   line of vermilion.  The artwork keeps the whole viewport.
-------------------------------------------------------------------*/

import { useEffect, useRef, useState } from 'react';
import { LANDMARKS } from '../world/layout';
import type { Landmark, LightMode, Season } from '../world/types';
import { Camera } from '../systems/camera';

interface Props {
  season: Season;
  light: LightMode;
  district: string;
  selected: Landmark | null;
  soundOn: boolean;
  muted: boolean;
  ambient: number;
  effects: number;
  camera: Camera;
  onSeason: (s: Season) => void;
  onLight: (l: LightMode) => void;
  onSound: (v: boolean) => void;
  onMute: (v: boolean) => void;
  onAmbient: (v: number) => void;
  onEffects: (v: number) => void;
  onSelect: (l: Landmark | null) => void;
}

const SEASONS: Array<{ id: Season; label: string; jp: string }> = [
  { id: 'spring', label: 'Spring', jp: '春' },
  { id: 'autumn', label: 'Autumn', jp: '秋' },
];

const LIGHTS: Array<{ id: LightMode; label: string }> = [
  { id: 'morning', label: 'Morning' },
  { id: 'midday', label: 'Midday' },
  { id: 'sunset', label: 'Sunset' },
];

export function WorldInterface(p: Props) {
  const [soundOpen, setSoundOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(true);
  const soundRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (soundRef.current && !soundRef.current.contains(e.target as Node)) setSoundOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const zoomBy = (f: number) => {
    p.camera.zoomAt(p.camera.vw / 2, p.camera.vh / 2, f);
  };

  const toggleFullscreen = () => {
    const el = document.documentElement;
    if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => undefined);
    else document.exitFullscreen?.().catch(() => undefined);
  };

  return (
    <div className="ui-layer">
      {/* ---------------- top left ---------------- */}
      <header className="ui-top-left">
        <h1 className="ui-title">
          <span className="ui-title-main">EDO</span>
          <span className="ui-title-year">1603</span>
        </h1>
        <div className="ui-subtitle">The Birth of Tokyo</div>
        <div className="ui-rule" />
        <p className="ui-blurb">
          Tokugawa Ieyasu&apos;s new capital, four years after the castle was first entered.
          <br />
          An illustrated journey into the world of early Edo.
        </p>
      </header>

      {/* ---------------- top right ---------------- */}
      <div className="ui-top-right">
        <div className="ui-cluster">
          <button
            className={`ui-btn ${p.soundOn ? 'is-on' : ''}`}
            onClick={() => {
              p.onSound(!p.soundOn);
              setSoundOpen((v) => !v);
            }}
            aria-pressed={p.soundOn}
            title="Soundscape"
          >
            <span className="ui-btn-jp">音</span>
            <span className="ui-btn-label">Sound</span>
          </button>
          {soundOpen && (
            <div className="ui-popover" ref={soundRef}>
              <div className="ui-pop-title">Soundscape</div>
              <label className="ui-slider">
                <span>Ambience</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={p.ambient}
                  onChange={(e) => p.onAmbient(Number(e.target.value))}
                />
              </label>
              <label className="ui-slider">
                <span>Effects</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={p.effects}
                  onChange={(e) => p.onEffects(Number(e.target.value))}
                />
              </label>
              <button className="ui-mini-btn" onClick={() => p.onMute(!p.muted)}>
                {p.muted ? 'Unmute' : 'Mute'}
              </button>
              <p className="ui-note">Original synthesis — wind, water, timber and birds.</p>
            </div>
          )}
        </div>

        <div className="ui-cluster ui-segmented" role="group" aria-label="Season">
          {SEASONS.map((s) => (
            <button
              key={s.id}
              className={`ui-seg ${p.season === s.id ? 'is-on' : ''}`}
              onClick={() => p.onSeason(s.id)}
              aria-pressed={p.season === s.id}
            >
              <span className="ui-seg-jp">{s.jp}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>

        <div className="ui-cluster ui-segmented" role="group" aria-label="Light">
          {LIGHTS.map((l) => (
            <button
              key={l.id}
              className={`ui-seg ui-seg-small ${p.light === l.id ? 'is-on' : ''}`}
              onClick={() => p.onLight(l.id)}
              aria-pressed={p.light === l.id}
            >
              {l.label}
            </button>
          ))}
        </div>

        <button className="ui-btn" onClick={toggleFullscreen} title="Fullscreen">
          <span className="ui-btn-jp">全</span>
          <span className="ui-btn-label">Fullscreen</span>
        </button>
      </div>

      {/* ---------------- bottom bar ---------------- */}
      <div className="ui-bottom-left">
        <div className="ui-cluster ui-zoom">
          <button className="ui-round" onClick={() => zoomBy(1.35)} title="Zoom in">
            +
          </button>
          <button className="ui-round" onClick={() => zoomBy(1 / 1.35)} title="Zoom out">
            −
          </button>
        </div>
        <button className="ui-text-btn" onClick={() => p.camera.flyTo(p.camera.tx, p.camera.ty, 1.5)}>
          Focus
        </button>
        <button className="ui-text-btn" onClick={() => p.camera.flyTo(p.camera.x, p.camera.y, 0.45)}>
          District
        </button>
        <button className="ui-text-btn" onClick={() => p.camera.fitOverview()}>
          Whole city
        </button>
      </div>

      <div className="ui-bottom-centre">
        <div className="ui-district">
          <span className="ui-district-rule" />
          <span className="ui-district-name">{p.district}</span>
          <span className="ui-district-rule" />
        </div>
        <div className="ui-district-sub">Edo Castle Town · Kantō · Japan</div>
      </div>

      {/* ---------------- navigator ---------------- */}
      {mapOpen && (
        <div className="ui-map">
          <div className="ui-map-head">
            <span>Navigator</span>
            <button className="ui-map-toggle" onClick={() => setMapOpen(false)} aria-label="Hide navigator">
              ×
            </button>
          </div>
          <MiniMap camera={p.camera} onSelect={(id) => {
            const lm = LANDMARKS.find((l) => l.id === id);
            if (lm) {
              p.camera.flyTo(lm.x, lm.y, lm.zoom);
              p.onSelect(lm);
            }
          }} />
        </div>
      )}
      {!mapOpen && (
        <button className="ui-map-reopen" onClick={() => setMapOpen(true)}>
          Navigator
        </button>
      )}

      {/* ---------------- landmark panel ---------------- */}
      {p.selected && (
        <aside className="ui-panel">
          <button className="ui-panel-close" onClick={() => p.onSelect(null)} aria-label="Close">
            ×
          </button>
          <div className="ui-panel-kanji">{p.selected.kanji}</div>
          <h2 className="ui-panel-title">{p.selected.name}</h2>
          <div className="ui-panel-period">{p.selected.period}</div>
          <div className="ui-rule ui-rule-short" />
          <p className="ui-panel-summary">{p.selected.summary}</p>
          <ul className="ui-panel-notes">
            {p.selected.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
          <button
            className="ui-panel-go"
            onClick={() => p.camera.flyTo(p.selected!.x, p.selected!.y, p.selected!.zoom)}
          >
            Move the camera here
          </button>
        </aside>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MiniMap({ camera, onSelect }: { camera: Camera; onSelect: (id: string) => void }) {
  const W = 188;
  const H = 132;
  const iso = (x: number, y: number) => ({
    x: (x - y) * 0.82,
    y: (x + y) * 0.45,
  });
  const minX = -1850;
  const maxX = 2650;
  const minY = -1300;
  const maxY = 1200;
  const s = Math.min(W / (maxX - minX), H / (maxY - minY));
  const offX = (W - (maxX - minX) * s) / 2 - minX * s;
  const offY = (H - (maxY - minY) * s) / 2 - minY * s;
  const pt = (x: number, y: number) => ({ x: iso(x, y).x * s + offX, y: iso(x, y).y * s + offY });

  const river: Array<[number, number]> = [
    [-1500, 520],
    [-400, 486],
    [250, 464],
    [1000, 562],
  ];
  const canal: Array<[number, number]> = [
    [330, 548],
    [30, 250],
    [-34, 8],
  ];

  const cam = iso(camera.x, camera.y);
  const vw = camera.vw / camera.zoom;
  const vh = camera.vh / camera.zoom;
  const view = {
    x: cam.x * s + offX - (vw / 2) * s,
    y: cam.y * s + offY - (vh / 2) * s,
    w: vw * s,
    h: vh * s,
  };

  /* hand-placed atlas marks — the true projection would crowd them */
  const MARKS: Record<string, [number, number]> = {
    castle: [72, 48],
    nihonbashi: [60, 88],
    dosanbori: [74, 70],
    samurai: [112, 54],
    merchant: [84, 94],
    sensoji: [140, 70],
    kanda: [136, 46],
    countryside: [122, 102],
  };

  return (
    <svg className="mini-map" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-label="City navigator">
      <rect x={0} y={0} width={W} height={H} className="mini-bg" />
      {/* water */}
      <path
        d={`M ${river.map(([x, y]) => `${pt(x, y).x},${pt(x, y).y}`).join(' L ')}`}
        className="mini-river"
        fill="none"
      />
      <path
        d={`M ${canal.map(([x, y]) => `${pt(x, y).x},${pt(x, y).y}`).join(' L ')}`}
        className="mini-river"
        fill="none"
      />
      {/* castle */}
      <polygon
        points={[
          pt(-800, -680),
          pt(-40, -660),
          pt(60, -400),
          pt(-300, -90),
          pt(-820, -320),
        ]
          .map((p) => `${p.x},${p.y}`)
          .join(' ')}
        className="mini-castle"
      />
      <rect
        x={view.x}
        y={view.y}
        width={Math.max(6, view.w)}
        height={Math.max(6, view.h)}
        className="mini-view"
      />
      {LANDMARKS.map((l) => {
        const m = MARKS[l.id];
        if (!m) return null;
        return (
          <g
            key={l.id}
            className="mini-dot"
            transform={`translate(${m[0]} ${m[1]})`}
            onClick={() => onSelect(l.id)}
          >
            <circle r={7} className="mini-dot-halo" />
            <circle r={3.2} />
            <title>{l.name}</title>
          </g>
        );
      })}
    </svg>
  );
}
