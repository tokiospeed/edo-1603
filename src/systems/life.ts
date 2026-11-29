/* ------------------------------------------------------------------
   EDO 1603 — living city
   Canvas layer: citizens, porters, monks, carts, boats, birds and
   airborne petals.  Everything is driven from the same plan-space
   paths as the city itself, so nothing ever drifts off its street.
-------------------------------------------------------------------*/

import type { Boat, Cart, Citizen, LightMode, Season, TreeSpec } from '../world/types';
import { type Pt, pointAt, polyLength } from '../world/geometry';
import type { Camera } from './camera';

const KIMONO = ['#4A5560', '#6B5A46', '#7C4A3E', '#4E6154', '#5A4A5E', '#8A7250', '#3F4A54'];
const HAT = '#C3B38C';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  kind: 'petal' | 'leaf' | 'smoke';
  spin: number;
  size: number;
}

export interface LifeSettings {
  season: Season;
  light: LightMode;
  reduced: boolean;
  alpha: number;
}

export class LifeSystem {
  private ctx: CanvasRenderingContext2D;
  private citizens: Citizen[] = [];
  private boats: Boat[] = [];
  private carts: Cart[] = [];
  private paths: Pt[][] = [];
  private boatPaths: Pt[][] = [];
  private cartPaths: Pt[][] = [];
  private particles: Particle[] = [];
  private seeds: TreeSpec[] = [];
  private settings: LifeSettings = {
    season: 'spring',
    light: 'midday',
    reduced: false,
    alpha: 1,
  };
  private time = 0;
  private birds: Array<{ x: number; y: number; z: number; vx: number; vy: number; phase: number }> = [];
  private smokeSpots: Array<[number, number, number]> = [
    [560, 300, 34],
    [300, 420, 30],
    [860, 150, 32],
    [640, -980, 28],
    [-380, -420, 30],
    [180, -760, 26],
    [980, -700, 32],
  ];

  constructor(canvas: HTMLCanvasElement, private camera: Camera) {
    this.ctx = canvas.getContext('2d', { alpha: true })!;
    for (let i = 0; i < 12; i++) {
      this.birds.push({
        x: Math.random() * 2000 - 800,
        y: Math.random() * 1600 - 900,
        z: 120 + Math.random() * 90,
        vx: 0.8 + Math.random() * 0.7,
        vy: (Math.random() - 0.5) * 0.4,
        phase: Math.random() * 6.28,
      });
    }
  }

  configure(p: {
    citizens: Citizen[];
    boats: Boat[];
    carts: Cart[];
    paths: Pt[][];
    boatPaths: Pt[][];
    cartPaths: Pt[][];
    trees: TreeSpec[];
  }) {
    this.citizens = p.citizens;
    this.boats = p.boats;
    this.carts = p.carts;
    this.paths = p.paths;
    this.boatPaths = p.boatPaths;
    this.cartPaths = p.cartPaths;
    this.seeds = p.trees.filter((t) => t.kind === 'blossom' || t.kind === 'maple' || t.kind === 'broadleaf');
  }

  setSettings(s: Partial<LifeSettings>) {
    this.settings = { ...this.settings, ...s };
  }

  /** visible plan-space bounds of the current viewport (generous) */
  private viewBounds() {
    const c = this.camera;
    const w = c.vw / c.zoom / 2 + 260;
    const h = c.vh / c.zoom / 2 + 260;
    return {
      x0: c.x - w * 1.5,
      x1: c.x + w * 1.5,
      y0: c.y - h * 1.5,
      y1: c.y + h * 1.5,
    };
  }

  update(dt: number) {
    this.time += dt;
    const s = this.settings;
    const bounds = this.viewBounds();

    // citizens
    for (const c of this.citizens) {
      const path = this.paths[c.path];
      if (!path) continue;
      const len = polyLength(path);
      c.t += c.speed * c.dir * dt;
      if (c.t > 1) c.t -= 1;
      if (c.t < 0) c.t += 1;
      void len;
    }
    for (const b of this.boats) {
      b.t += b.speed * b.dir * dt;
      if (b.t > 1) b.t -= 1;
      if (b.t < 0) b.t += 1;
    }
    for (const k of this.carts) {
      k.t += k.speed * k.dir * dt;
      if (k.t > 1) k.t -= 1;
      if (k.t < 0) k.t += 1;
    }

    // birds
    for (const b of this.birds) {
      b.x += b.vx * dt * 6;
      b.y += b.vy * dt * 6;
      b.phase += dt * 5;
      if (b.x > 1800) b.x = -1400;
    }

    // particles
    if (!s.reduced && s.alpha > 0.35) {
      const want = s.season === 'spring' ? 26 : 20;
      if (this.particles.length < want && Math.random() < 0.5) {
        const seed = this.seeds[Math.floor(Math.random() * this.seeds.length)];
        if (seed) {
          const isPetal = s.season === 'spring';
          this.particles.push({
            x: seed.x + (Math.random() - 0.5) * 26,
            y: seed.y + (Math.random() - 0.5) * 26,
            z: 20 + Math.random() * 30,
            vx: (Math.random() - 0.5) * 5,
            vy: (Math.random() - 0.5) * 5,
            vz: -2.4 - Math.random() * 2,
            life: 0,
            max: 5 + Math.random() * 5,
            kind: isPetal ? 'petal' : 'leaf',
            spin: Math.random() * 6.28,
            size: isPetal ? 1.6 + Math.random() * 1.1 : 2.2 + Math.random() * 1.4,
          });
        }
      }
      // cooking smoke
      if (Math.random() < 0.22) {
        const spot = this.smokeSpots[Math.floor(Math.random() * this.smokeSpots.length)];
        this.particles.push({
          x: spot[0] + (Math.random() - 0.5) * 8,
          y: spot[1] + (Math.random() - 0.5) * 8,
          z: spot[2],
          vx: (Math.random() - 0.5) * 1.6 + 1.2,
          vy: (Math.random() - 0.5) * 1.6,
          vz: 5 + Math.random() * 4,
          life: 0,
          max: 7 + Math.random() * 5,
          kind: 'smoke',
          spin: 0,
          size: 1.5 + Math.random() * 1.2,
        });
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.spin += dt * 2;
      if (p.kind === 'smoke') {
        p.vx += 0.3 * dt;
        p.size += dt * 0.7;
        p.vz *= 1 - dt * 0.35;
      }
      if (p.z < 0 || p.life > p.max) this.particles.splice(i, 1);
    }
    void bounds;
  }

  draw() {
    const ctx = this.ctx;
    const cam = this.camera;
    const s = this.settings;
    ctx.clearRect(0, 0, cam.vw, cam.vh);
    if (s.alpha <= 0.01) return;
    ctx.globalAlpha = s.alpha;

    const detail = cam.zoom >= 0.78;

    /* ---------------- citizens ---------------- */
    const ordered = this.citizens
      .map((c) => {
        const path = this.paths[c.path];
        if (!path) return null;
        const len = polyLength(path);
        const { p, dir } = pointAt(path, c.t * len);
        const nx = -dir.y;
        const ny = dir.x;
        const px = p.x + nx * c.offset;
        const py = p.y + ny * c.offset;
        return { c, px, py, dir, depth: px + py };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null)
      .sort((a, b) => a.depth - b.depth);

    for (const o of ordered) {
      const sc = cam.toScreen(o.px, o.py, 0);
      if (sc.x < -60 || sc.x > cam.vw + 60 || sc.y < -60 || sc.y > cam.vh + 60) continue;
      this.drawCitizen(ctx, sc.x, sc.y, o.c, o.dir, detail, cam.zoom);
    }

    /* ---------------- carts ---------------- */
    const cartsOrdered = this.carts
      .map((k) => {
        const path = this.cartPaths[k.path];
        if (!path) return null;
        const len = polyLength(path);
        const { p, dir } = pointAt(path, k.t * len);
        return { k, p, dir, depth: p.x + p.y };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null)
      .sort((a, b) => a.depth - b.depth);
    for (const o of cartsOrdered) {
      const sc = cam.toScreen(o.p.x, o.p.y, 0);
      if (sc.x < -120 || sc.x > cam.vw + 120 || sc.y < -120 || sc.y > cam.vh + 120) continue;
      this.drawCart(ctx, sc.x, sc.y, o.k, o.dir, detail, cam.zoom);
    }

    /* ---------------- boats ---------------- */
    const boatsOrdered = this.boats
      .map((b) => {
        const path = this.boatPaths[b.path];
        if (!path) return null;
        const len = polyLength(path);
        const { p, dir } = pointAt(path, b.t * len);
        const nx = -dir.y;
        const ny = dir.x;
        const px = p.x + nx * b.offset;
        const py = p.y + ny * b.offset;
        return { b, px, py, dir, depth: px + py };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null)
      .sort((a, b) => a.depth - b.depth);
    for (const o of boatsOrdered) {
      const sc = cam.toScreen(o.px, o.py, 0);
      if (sc.x < -160 || sc.x > cam.vw + 160 || sc.y < -160 || sc.y > cam.vh + 160) continue;
      this.drawBoat(ctx, sc.x, sc.y, o.b, o.dir, detail, cam.zoom);
    }

    /* ---------------- birds ---------------- */
    if (cam.zoom > 0.4) {
      ctx.strokeStyle = 'rgba(40,42,44,0.55)';
      ctx.lineWidth = Math.max(0.6, cam.zoom * 0.7);
      for (const b of this.birds) {
        const sc = cam.toScreen(b.x, b.y, b.z);
        if (sc.x < -20 || sc.x > cam.vw + 20 || sc.y < -20 || sc.y > cam.vh + 20) continue;
        const flap = Math.sin(b.phase) * 1.8 * cam.zoom;
        const w = 2.6 * cam.zoom;
        ctx.beginPath();
        ctx.moveTo(sc.x - w, sc.y + flap);
        ctx.quadraticCurveTo(sc.x - w * 0.4, sc.y - 1 * cam.zoom, sc.x, sc.y);
        ctx.quadraticCurveTo(sc.x + w * 0.4, sc.y - 1 * cam.zoom, sc.x + w, sc.y + flap);
        ctx.stroke();
      }
    }

    /* ---------------- particles ---------------- */
    for (const p of this.particles) {
      const sc = cam.toScreen(p.x, p.y, Math.max(0, p.z));
      if (sc.x < -30 || sc.x > cam.vw + 30 || sc.y < -30 || sc.y > cam.vh + 30) continue;
      const fade = 1 - p.life / p.max;
      if (p.kind === 'smoke') {
        ctx.globalAlpha = s.alpha * 0.16 * fade;
        ctx.fillStyle = '#cfc6b3';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, p.size * cam.zoom, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'petal') {
        ctx.globalAlpha = s.alpha * 0.85 * fade;
        ctx.fillStyle = '#D3A0A0';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, p.size * cam.zoom, p.size * 0.55 * cam.zoom, p.spin, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = s.alpha * 0.8 * fade;
        ctx.fillStyle = '#A86E54';
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, p.size * cam.zoom, p.size * 0.7 * cam.zoom, p.spin, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  /* -------------------- individual figures -------------------- */

  private drawCitizen(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    c: Citizen,
    dir: Pt,
    detail: boolean,
    zoom: number,
  ) {
    const H = 6.2 * c.scale * zoom;
    if (H < 1.1) {
      ctx.fillStyle = c.kind === 'samurai' || c.kind === 'retainer' ? '#3B3F46' : '#4A4034';
      ctx.fillRect(sx - 0.7, sy - H, 1.4, H);
      return;
    }
    const colour = KIMONO[Math.floor(c.hue * KIMONO.length) % KIMONO.length];
    const phase = this.time * 7 + c.hue * 12;
    const swing = Math.sin(phase) * (c.kind === 'samurai' ? 0.35 : 0.85);
    const bob = Math.abs(Math.sin(phase)) * H * 0.03;

    ctx.save();
    ctx.translate(sx, sy - bob);
    // facing: squash horizontally by travel direction for a hint of turn
    const face = dir.x + dir.y < 0 ? -1 : 1;

    // shadow
    ctx.fillStyle = 'rgba(40,38,32,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, H * 0.26, H * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!detail) {
      ctx.fillStyle = colour;
      ctx.fillRect(-H * 0.16, -H * 0.62, H * 0.32, H * 0.62);
      ctx.fillStyle = '#C8B08E';
      ctx.beginPath();
      ctx.arc(0, -H * 0.72, H * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // legs
    ctx.strokeStyle = '#3A342C';
    ctx.lineWidth = Math.max(0.8, H * 0.075);
    ctx.beginPath();
    ctx.moveTo(0, -H * 0.44);
    ctx.lineTo(swing * H * 0.2, 0);
    ctx.moveTo(0, -H * 0.44);
    ctx.lineTo(-swing * H * 0.2, 0);
    ctx.stroke();

    // torso / kimono
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-H * 0.16, -H * 0.42);
    ctx.lineTo(-H * 0.2, -H * 0.82);
    ctx.lineTo(H * 0.2, -H * 0.82);
    ctx.lineTo(H * 0.16, -H * 0.42);
    ctx.closePath();
    ctx.fill();
    // obi
    ctx.fillStyle = '#C1A267';
    ctx.fillRect(-H * 0.17, -H * 0.55, H * 0.34, H * 0.07);

    // arms
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(0.7, H * 0.06);
    ctx.beginPath();
    ctx.moveTo(-H * 0.16, -H * 0.78);
    ctx.lineTo(-H * 0.24, -H * 0.5 + swing * H * 0.12);
    ctx.moveTo(H * 0.16, -H * 0.78);
    ctx.lineTo(H * 0.24, -H * 0.52 - swing * H * 0.12);
    ctx.stroke();

    // head
    ctx.fillStyle = '#C8B08E';
    ctx.beginPath();
    ctx.arc(0, -H * 0.88, H * 0.1, 0, Math.PI * 2);
    ctx.fill();

    if (c.kind === 'samurai' || c.kind === 'retainer' || c.kind === 'messenger') {
      // sugegasa: a conical straw hat, narrow enough to read as a hat
      ctx.fillStyle = HAT;
      ctx.beginPath();
      ctx.moveTo(-H * 0.2, -H * 0.94);
      ctx.quadraticCurveTo(0, -H * 1.22, H * 0.2, -H * 0.94);
      ctx.quadraticCurveTo(0, -H * 0.88, -H * 0.2, -H * 0.94);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6B5A46';
      ctx.lineWidth = Math.max(0.5, H * 0.03);
      ctx.stroke();
      // swords
      if (c.kind === 'samurai') {
        ctx.strokeStyle = '#2C2A26';
        ctx.lineWidth = Math.max(0.6, H * 0.045);
        ctx.beginPath();
        ctx.moveTo(face * H * 0.16, -H * 0.52);
        ctx.lineTo(face * H * 0.3, -H * 0.2);
        ctx.stroke();
      }
    } else if (c.kind === 'monk') {
      ctx.fillStyle = '#5A4A3A';
      ctx.beginPath();
      ctx.arc(0, -H * 0.88, H * 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.kind === 'worker' || c.kind === 'craftsman') {
      ctx.fillStyle = '#6E5A3E';
      ctx.beginPath();
      ctx.ellipse(0, -H * 0.95, H * 0.14, H * 0.06, 0, Math.PI, 0);
      ctx.fill();
    }

    if (c.cargo === 'basket') {
      ctx.fillStyle = '#B99A64';
      ctx.beginPath();
      ctx.ellipse(face * H * 0.28, -H * 0.46, H * 0.11, H * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.cargo === 'pole') {
      ctx.strokeStyle = '#6B5537';
      ctx.lineWidth = Math.max(0.6, H * 0.05);
      ctx.beginPath();
      ctx.moveTo(-H * 0.3, -H * 0.95);
      ctx.lineTo(H * 0.3, -H * 0.62);
      ctx.stroke();
      ctx.fillStyle = '#A98A55';
      ctx.beginPath();
      ctx.ellipse(-H * 0.3, -H * 0.9, H * 0.08, H * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(H * 0.3, -H * 0.66, H * 0.08, H * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.cargo === 'crate') {
      ctx.fillStyle = '#8A7049';
      ctx.fillRect(-H * 0.3, -H * 0.6, H * 0.22, H * 0.16);
    } else if (c.cargo === 'sack') {
      ctx.fillStyle = '#C1B48C';
      ctx.beginPath();
      ctx.ellipse(face * H * 0.26, -H * 0.5, H * 0.1, H * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCart(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    k: Cart,
    dir: Pt,
    detail: boolean,
    zoom: number,
  ) {
    const L = 19 * k.scale * zoom;
    if (L < 1.6) return;
    const angle = Math.atan2((dir.x + dir.y) * 0.45, (dir.x - dir.y) * 0.82);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(40,38,32,0.16)';
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.62, L * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    if (k.kind === 'oxcart') {
      // draft animal
      ctx.fillStyle = '#6B5A46';
      ctx.beginPath();
      ctx.ellipse(L * 0.62, -L * 0.28, L * 0.26, L * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(L * 0.9, -L * 0.42, L * 0.13, L * 0.09, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4A4034';
      ctx.lineWidth = Math.max(0.6, L * 0.045);
      const legPhase = Math.sin(this.time * 6) * 0.16;
      ctx.beginPath();
      ctx.moveTo(L * 0.52, -L * 0.16);
      ctx.lineTo(L * 0.52 + legPhase * L * 0.2, 0);
      ctx.moveTo(L * 0.72, -L * 0.16);
      ctx.lineTo(L * 0.72 - legPhase * L * 0.2, 0);
      ctx.stroke();
    }

    // bed
    ctx.fillStyle = '#7B6543';
    ctx.fillRect(-L * 0.5, -L * 0.34, L * 0.95, L * 0.2);
    ctx.strokeStyle = '#4E3E2A';
    ctx.lineWidth = Math.max(0.5, L * 0.03);
    ctx.strokeRect(-L * 0.5, -L * 0.34, L * 0.95, L * 0.2);
    // shafts
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, -L * 0.26);
    ctx.lineTo(-L * 0.86, -L * 0.18);
    ctx.stroke();

    // wheels
    const spin = this.time * 5;
    for (const wx of [-L * 0.3, L * 0.28]) {
      ctx.strokeStyle = '#4E3E2A';
      ctx.lineWidth = Math.max(0.7, L * 0.045);
      ctx.beginPath();
      ctx.arc(wx, -L * 0.14, L * 0.16, 0, Math.PI * 2);
      ctx.stroke();
      if (detail) {
        ctx.lineWidth = Math.max(0.4, L * 0.022);
        for (let i = 0; i < 4; i++) {
          const a = spin + (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(wx - Math.cos(a) * L * 0.15, -L * 0.14 - Math.sin(a) * L * 0.15);
          ctx.lineTo(wx + Math.cos(a) * L * 0.15, -L * 0.14 + Math.sin(a) * L * 0.15);
          ctx.stroke();
        }
      }
    }

    // cargo
    if (k.cargo === 'timber') {
      ctx.strokeStyle = '#8E7049';
      ctx.lineWidth = Math.max(0.8, L * 0.06);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-L * 0.42, -L * (0.4 + i * 0.07));
        ctx.lineTo(L * 0.36, -L * (0.4 + i * 0.07));
        ctx.stroke();
      }
    } else if (k.cargo === 'sacks') {
      ctx.fillStyle = '#C1B48C';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(-L * 0.3 + i * L * 0.2, -L * 0.46, L * 0.1, L * 0.08, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (k.cargo === 'produce') {
      ctx.fillStyle = '#7C7A55';
      ctx.fillRect(-L * 0.4, -L * 0.56, L * 0.7, L * 0.2);
    } else {
      ctx.fillStyle = '#8C897C';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(-L * 0.32 + i * L * 0.16, -L * 0.42 - (i % 2) * L * 0.05, L * 0.075, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawBoat(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    b: Boat,
    dir: Pt,
    detail: boolean,
    zoom: number,
  ) {
    const L = 33 * b.scale * zoom;
    if (L < 2.2) return;
    const angle = Math.atan2((dir.x + dir.y) * 0.45, (dir.x - dir.y) * 0.82);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(angle);

    // wake
    ctx.strokeStyle = 'rgba(226,236,230,0.35)';
    ctx.lineWidth = Math.max(0.6, L * 0.035);
    ctx.beginPath();
    ctx.moveTo(-L * 0.45, -L * 0.1);
    ctx.quadraticCurveTo(-L * 0.9, -L * 0.22, -L * 1.35, -L * 0.05);
    ctx.moveTo(-L * 0.45, L * 0.1);
    ctx.quadraticCurveTo(-L * 0.9, L * 0.24, -L * 1.35, L * 0.06);
    ctx.stroke();

    // hull
    ctx.fillStyle = '#6B5537';
    ctx.beginPath();
    ctx.moveTo(L * 0.55, 0);
    ctx.quadraticCurveTo(L * 0.1, -L * 0.2, -L * 0.42, -L * 0.16);
    ctx.quadraticCurveTo(-L * 0.55, 0, -L * 0.42, L * 0.16);
    ctx.quadraticCurveTo(L * 0.1, L * 0.2, L * 0.55, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4E3E2A';
    ctx.fillRect(-L * 0.45, -L * 0.03, L * 0.95, L * 0.06);

    // gunwale
    ctx.strokeStyle = '#8A7049';
    ctx.lineWidth = Math.max(0.6, L * 0.03);
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(L * 0.08, -L * 0.19, -L * 0.42, -L * 0.15);
    ctx.stroke();

    if (b.cargo === 'rice' || b.cargo === 'goods') {
      ctx.fillStyle = '#CFC19A';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(-L * 0.22 + i * L * 0.16, -L * 0.14, L * 0.09, L * 0.07, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.cargo === 'timber') {
      ctx.strokeStyle = '#8E7049';
      ctx.lineWidth = Math.max(0.7, L * 0.045);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-L * 0.34, -L * (0.08 + i * 0.05));
        ctx.lineTo(L * 0.3, -L * (0.08 + i * 0.05));
        ctx.stroke();
      }
    } else if (b.cargo === 'pottery') {
      ctx.fillStyle = '#7C4A3E';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(-L * 0.22 + i * L * 0.17, -L * 0.14, L * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.cargo === 'passenger') {
      ctx.fillStyle = '#5A4A3A';
      ctx.fillRect(-L * 0.05, -L * 0.3, L * 0.24, L * 0.16);
    }

    if (detail) {
      // boatman with a pole
      const bx = L * 0.3;
      ctx.strokeStyle = '#3A342C';
      ctx.lineWidth = Math.max(0.6, L * 0.028);
      ctx.beginPath();
      ctx.moveTo(bx, -L * 0.1);
      ctx.lineTo(bx, -L * 0.32);
      ctx.stroke();
      ctx.fillStyle = '#6B5A46';
      ctx.fillRect(bx - L * 0.045, -L * 0.44, L * 0.09, L * 0.13);
      ctx.fillStyle = '#C8B08E';
      ctx.beginPath();
      ctx.arc(bx, -L * 0.47, L * 0.035, 0, Math.PI * 2);
      ctx.fill();
      // pole
      ctx.strokeStyle = '#6B5537';
      ctx.lineWidth = Math.max(0.5, L * 0.022);
      ctx.beginPath();
      ctx.moveTo(bx + L * 0.05, -L * 0.5);
      ctx.lineTo(bx - L * 0.22, L * 0.16);
      ctx.stroke();
    }
    ctx.restore();
  }
}
