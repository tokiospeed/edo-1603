/* ------------------------------------------------------------------
   EDO 1603 — camera
   Pointer-centred zoom, inertial dragging, stable bounds.
   The camera lives outside React so that panning never re-renders
   the world tree.
-------------------------------------------------------------------*/

import { ISO_X, ISO_Y, clamp, unproject } from '../world/geometry';
import { ZOOM } from '../world/palette';

const isoX = (x: number, y: number) => (x - y) * ISO_X;
const isoY = (x: number, y: number) => (x + y) * ISO_Y;

/** content bounds in screen(iso) space used by the overview fit */
const CONTENT = { minX: -1900, maxX: 2700, minY: -1400, maxY: 1180 };

export class Camera {
  /** current */
  x = 120;
  y = -180;
  zoom: number = ZOOM.OVERVIEW;
  /** target */
  tx = 120;
  ty = -180;
  tzoom: number = ZOOM.OVERVIEW;
  vw = 1000;
  vh = 700;
  minZoom = ZOOM.MIN;
  maxZoom = ZOOM.MAX;
  /** true while the user is directly manipulating */
  interacting = false;

  setViewport(w: number, h: number) {
    this.vw = w;
    this.vh = h;
  }

  get camIsoX() {
    return isoX(this.x, this.y);
  }
  get camIsoY() {
    return isoY(this.x, this.y);
  }

  /** plan -> screen pixels */
  toScreen(px: number, py: number, pz = 0): { x: number; y: number } {
    return {
      x: (isoX(px, py) - this.camIsoX) * this.zoom + this.vw / 2,
      y: (isoY(px, py) - this.camIsoY) * this.zoom - pz * 0.92 * this.zoom + this.vh / 2,
    };
  }

  /** screen pixels -> plan */
  toPlan(sx: number, sy: number): { x: number; y: number } {
    const ix = (sx - this.vw / 2) / this.zoom + this.camIsoX;
    const iy = (sy - this.vh / 2) / this.zoom + this.camIsoY;
    return unproject(ix, iy);
  }

  /** the plan-space bounding box of what the viewport can see */
  visibleBounds(): { x0: number; x1: number; y0: number; y1: number } {
    const corners = [
      this.toPlan(0, 0),
      this.toPlan(this.vw, 0),
      this.toPlan(0, this.vh),
      this.toPlan(this.vw, this.vh),
    ];
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const c of corners) {
      if (c.x < x0) x0 = c.x;
      if (c.x > x1) x1 = c.x;
      if (c.y < y0) y0 = c.y;
      if (c.y > y1) y1 = c.y;
    }
    return { x0, x1, y0, y1 };
  }

  /** zoom about a screen point, keeping the plan coordinate beneath it fixed */
  zoomAt(sx: number, sy: number, factor: number) {
    const before = this.toPlan(sx, sy);
    const nz = clamp(this.zoom * factor, this.minZoom, this.maxZoom);
    if (nz === this.zoom) return;
    const ix = isoX(before.x, before.y) - (sx - this.vw / 2) / nz;
    const iy = isoY(before.x, before.y) - (sy - this.vh / 2) / nz;
    const p = unproject(ix, iy);
    this.zoom = nz;
    this.tzoom = nz;
    this.x = p.x;
    this.y = p.y;
    this.tx = p.x;
    this.ty = p.y;
    this.clampNow();
  }

  /** pan by a screen-space delta (drag) */
  panBy(dx: number, dy: number) {
    const ix = this.camIsoX - dx / this.zoom;
    const iy = this.camIsoY - dy / this.zoom;
    const p = unproject(ix, iy);
    this.x = p.x;
    this.y = p.y;
    this.tx = p.x;
    this.ty = p.y;
    this.clampNow();
  }

  /** smooth animated move to a plan coordinate */
  flyTo(px: number, py: number, zoom: number, instant = false) {
    this.tx = px;
    this.ty = py;
    this.tzoom = clamp(zoom, this.minZoom, this.maxZoom);
    if (instant) {
      this.x = this.tx;
      this.y = this.ty;
      this.zoom = this.tzoom;
    }
  }

  fitOverview() {
    const w = CONTENT.maxX - CONTENT.minX;
    const h = CONTENT.maxY - CONTENT.minY;
    const z = clamp(Math.min(this.vw / w, this.vh / h) * 0.98, this.minZoom, this.maxZoom);
    const cx = (CONTENT.minX + CONTENT.maxX) / 2;
    const cy = (CONTENT.minY + CONTENT.maxY) / 2;
    const p = unproject(cx, cy);
    this.flyTo(p.x, p.y, z);
  }

  private clampNow() {
    const lim = { x0: -2050, x1: 2450, y0: -1900, y1: 1750 };
    this.x = clamp(this.x, lim.x0, lim.x1);
    this.y = clamp(this.y, lim.y0, lim.y1);
    this.tx = clamp(this.tx, lim.x0, lim.x1);
    this.ty = clamp(this.ty, lim.y0, lim.y1);
  }

  /** critically-damped-ish interpolation */
  update(dt: number) {
    const k = 1 - Math.exp(-dt * 9);
    const kz = 1 - Math.exp(-dt * 8);
    this.x += (this.tx - this.x) * k;
    this.y += (this.ty - this.y) * k;
    this.zoom += (this.tzoom - this.zoom) * kz;
    if (Math.abs(this.tx - this.x) < 0.02) this.x = this.tx;
    if (Math.abs(this.ty - this.y) < 0.02) this.y = this.ty;
    if (Math.abs(this.tzoom - this.zoom) < 0.0004) this.zoom = this.tzoom;
    /* the zoom is the one number everything else depends on: keep it
       strictly inside its limits so no downstream scale can go negative */
    this.zoom = clamp(this.zoom, this.minZoom, this.maxZoom);
  }

  /** write the transform into an SVG <g> */
  apply(g: SVGGElement | null) {
    if (!g) return;
    const t = `translate(${this.vw / 2} ${this.vh / 2}) scale(${this.zoom}) translate(${-this.camIsoX} ${-this.camIsoY})`;
    if (g.getAttribute('transform') !== t) g.setAttribute('transform', t);
  }
}
