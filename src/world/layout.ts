/* ------------------------------------------------------------------
   EDO 1603 — world layout
   The geography of an early Edo castle town in the year 1603:
   a developing castle on a low plateau, the Nihonbashi river, the
   Dōsan-bori canal, the Sumida beyond, the tidal bay to the south
   east, and the agricultural plain that surrounds the walls.
-------------------------------------------------------------------*/

import {
  type Pt,
  type Rng,
  chance,
  centroid,
  mulberry32,
  pick,
  polyLength,
  rand,
  randInt,
  ribbon,
  scalePoly,
} from './geometry';
import {
  type Boat,
  type BuildingSpec,
  type Cart,
  type Citizen,
  type FieldSpec,
  type Landmark,
  type RoadSpec,
  type TreeSpec,
  type WallSpec,
  type WaterSpec,
} from './types';
import { ACCENT, ENV, FAMILY_SKIN, GROUND, ROOF, WALL, WOOD } from './palette';
import { shade } from './paint';

/* ============================ GEOGRAPHY ============================ */

export const CASTLE_INNER: Pt[] = [
  { x: -800, y: -680 },
  { x: -440, y: -750 },
  { x: -40, y: -660 },
  { x: 60, y: -400 },
  { x: -30, y: -150 },
  { x: -300, y: -90 },
  { x: -580, y: -140 },
  { x: -820, y: -320 },
];

export const CASTLE_OUTER: Pt[] = [
  { x: -890, y: -740 },
  { x: -440, y: -812 },
  { x: 50, y: -725 },
  { x: 125, y: -402 },
  { x: 62, y: -92 },
  { x: -300, y: 18 },
  { x: -655, y: -18 },
  { x: -892, y: -292 },
];

export const CASTLE_PLATEAU_Z = 58;

/* The edge of the built-up town.  A town does not stop at a line: it
   frays into kitchen gardens, orchards and hamlets.  The boundary is
   therefore walked with a little noise so that it never reads as a
   drawn polygon.  Everything that has to know where the town ends —
   the ground paint, the paddy fields, the fringe of trees — uses this
   one ring. */
export const TOWN_RING: Pt[] = (() => {
  const corners: Pt[] = [
    { x: -1520, y: -1420 },
    { x: 1720, y: -1460 },
    { x: 1900, y: -600 },
    { x: 1880, y: 120 },
    { x: 1780, y: 640 },
    { x: 1000, y: 980 },
    { x: -200, y: 1080 },
    { x: -1100, y: 900 },
    { x: -1560, y: 300 },
  ];
  const rng = mulberry32(8181);
  const out: Pt[] = [];
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const steps = 11;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const jitter = (rng() - 0.5) * 210;
      const nx = -(b.y - a.y);
      const ny = b.x - a.x;
      const len = Math.hypot(nx, ny) || 1;
      const k = jitter / len;
      out.push({
        x: a.x + (b.x - a.x) * t + nx * k,
        y: a.y + (b.y - a.y) * t + ny * k,
      });
    }
  }
  return out;
})();

export const NIHONBASHI_RIVER: Pt[] = [
  { x: -2600, y: 780 },
  { x: -1900, y: 740 },
  { x: -1300, y: 690 },
  { x: -800, y: 640 },
  { x: -400, y: 600 },
  { x: -100, y: 572 },
  { x: 250, y: 548 },
  { x: 560, y: 545 },
  { x: 880, y: 575 },
  { x: 1080, y: 640 },
];

export const DOSANBORI: Pt[] = [
  { x: 330, y: 548 },
  { x: 252, y: 470 },
  { x: 182, y: 398 },
  { x: 104, y: 328 },
  { x: 30, y: 250 },
  { x: -18, y: 168 },
  { x: -46, y: 88 },
  { x: -34, y: -10 },
  { x: 12, y: -130 },
];

export const SUMIDA: Pt[] = [
  { x: 1520, y: -1820 },
  { x: 1400, y: -1350 },
  { x: 1310, y: -950 },
  { x: 1250, y: -600 },
  { x: 1252, y: -250 },
  { x: 1284, y: 80 },
  { x: 1306, y: 330 },
  { x: 1316, y: 430 },
];

/** the tidal bay — an early Edo coastline, nothing like the modern reclaimed shore */
export const COAST: Pt[] = [
  { x: -1180, y: 1760 },
  { x: -860, y: 1640 },
  { x: -560, y: 1575 },
  { x: -240, y: 1545 },
  { x: 60, y: 1470 },
  { x: 250, y: 1370 },
  { x: 350, y: 1225 },
  { x: 520, y: 1200 },
  { x: 660, y: 1270 },
  { x: 780, y: 1160 },
  { x: 900, y: 1010 },
  { x: 985, y: 830 },
  { x: 1060, y: 640 },
  { x: 1210, y: 520 },
  { x: 1300, y: 415 },
  { x: 1420, y: 360 },
  { x: 1520, y: 250 },
  { x: 1650, y: 210 },
  { x: 1790, y: 95 },
  { x: 1930, y: 40 },
  { x: 2080, y: -80 },
  { x: 2240, y: -150 },
  { x: 2420, y: -290 },
  { x: 2620, y: -430 },
];

export const BAY_POLY: Pt[] = [
  ...COAST,
  { x: 2700, y: -700 },
  { x: 2700, y: 2200 },
  { x: -1300, y: 2200 },
];

/** the castle moat — a ring of water between outer and inner banks */
export const MOAT_POLY: Pt[] = [...CASTLE_OUTER, ...[...CASTLE_INNER].reverse()];

/* ============================== ROADS ============================== */

const p = (x: number, y: number) => ({ x, y });

export const ROADS: RoadSpec[] = [
  {
    id: 'tokaido',
    kind: 'main',
    width: 27,
    pts: [
      p(250, 452),
      p(252, 330),
      p(300, 208),
      p(402, 92),
      p(520, -40),
      p(620, -230),
      p(700, -430),
      p(780, -640),
      p(850, -860),
      p(900, -1100),
      p(980, -1400),
      p(1060, -1780),
    ],
  },
  {
    id: 'nihonbashi-row',
    kind: 'main',
    width: 21,
    pts: [
      p(-1500, 520),
      p(-900, 500),
      p(-400, 486),
      p(-60, 474),
      p(250, 464),
      p(620, 492),
      p(1000, 562),
      p(1480, 700),
    ],
  },
  {
    id: 'south-bank',
    kind: 'lane',
    width: 16,
    pts: [p(-1000, 706), p(-300, 700), p(250, 700), p(800, 742), p(1320, 846)],
  },
  {
    id: 'castle-approach',
    kind: 'main',
    width: 19,
    pts: [p(8, -158), p(40, -40), p(122, 62), p(202, 172), p(262, 300), p(300, 424), p(252, 462)],
  },
  {
    id: 'kanda-lane',
    kind: 'lane',
    width: 17,
    pts: [p(620, -230), p(520, -420), p(420, -620), p(380, -860), p(300, -1120), p(220, -1420)],
  },
  {
    id: 'asakusa-road',
    kind: 'main',
    width: 19,
    pts: [p(780, -640), p(900, -702), p(1012, -764), p(1140, -840)],
  },
  {
    id: 'sumida-bank',
    kind: 'lane',
    width: 15,
    pts: [p(1150, -900), p(1130, -620), p(1150, -300), p(1180, 40), p(1210, 280)],
  },
  {
    id: 'canal-street',
    kind: 'lane',
    width: 14,
    pts: [p(386, 520), p(306, 442), p(232, 368), p(156, 296), p(84, 218), p(36, 136), p(8, 58)],
  },
  {
    id: 'east-market',
    kind: 'lane',
    width: 16,
    pts: [p(420, 92), p(560, 150), p(720, 190), p(900, 200), p(1060, 170)],
  },
  {
    id: 'field-road',
    kind: 'path',
    width: 12,
    pts: [p(900, -1100), p(1120, -1080), p(1340, -1000), p(1540, -880), p(1700, -720)],
  },
  {
    id: 'southern-village-road',
    kind: 'path',
    width: 13,
    pts: [p(1000, 562), p(1180, 660), p(1340, 800), p(1460, 980), p(1520, 1200)],
  },
  {
    id: 'western-road',
    kind: 'path',
    width: 13,
    pts: [p(-400, 486), p(-640, 400), p(-900, 340), p(-1200, 300), p(-1560, 300)],
  },
];

/* ============================ LANDMARKS =========================== */

export const LANDMARKS: Landmark[] = [
  {
    id: 'castle',
    name: 'Edo Castle',
    kanji: '江戸城',
    period: '1603 — under construction',
    x: -400,
    y: -400,
    zoom: 1.5,
    district: 'Castle',
    summary:
      'Tokugawa Ieyasu has made the old Hōjō stronghold the seat of the new shogunate. The great keep is still years away — what stands here is a working headquarters of walls, gates, palaces and constant construction.',
    notes: [
      'The main tenshu is not yet built: the famous five-storey keep would only be completed in 1607, and even then never in its final form.',
      'The defences are earthen banks (ishigaki) crowned with a timber palisade — the great dressed-stone walls of the later castle are still decades away.',
      'Carpenters, quarrymen and horse teams are already reshaping the hill.',
    ],
  },
  {
    id: 'nihonbashi',
    name: 'Nihonbashi Bridge',
    kanji: '日本橋',
    period: '1603 — newly raised',
    x: 250,
    y: 548,
    zoom: 1.9,
    district: 'Nihonbashi',
    summary:
      'A timber bridge raised across the river in the very year of the shogunate. Nihonbashi becomes the measuring point from which the highways of Japan are counted — the origin of "distance from the bridge".',
    notes: [
      'A plain wooden arched span with timber piers, plank decking and rope-bound railings.',
      'Banked earth ramps carry the road on to the northern merchant street.',
      'Rice, timber, textiles and pottery pass beneath it every day.',
    ],
  },
  {
    id: 'dosanbori',
    name: 'Dōsan-bori Canal',
    kanji: '道三堀',
    period: 'early Edo waterway',
    x: 150,
    y: 300,
    zoom: 1.8,
    district: 'Dōsan-bori',
    summary:
      'A narrow canal cut north from the Nihonbashi river to the southern moat of the castle. It is the working throat of the town: the cheapest way to move heavy loads into a city still growing from a marsh.',
    notes: [
      'Timber revetments, small landing stages and plank bridges along the banks.',
      'Flat-bottomed boats carry rice sacks, roof tiles, firewood and stone.',
      'Warehouses crowd the towpaths where the carts cannot follow.',
    ],
  },
  {
    id: 'samurai',
    name: 'Samurai Compounds',
    kanji: '武家屋敷',
    period: 'daimyo and retainer estates',
    x: 180,
    y: -820,
    zoom: 1.6,
    district: 'Samurai District',
    summary:
      'Ordered estates of daimyo and high retainers, set back from the roads behind plastered walls and timber gates. Between the gate and the reception hall lies a garden that says everything about rank.',
    notes: [
      'Irregular plot sizes: some are a single hall, others hold halls, stables and walled gardens.',
      'Hipped tile roofs over post-and-beam halls; engawa verandas face the inner garden.',
      'Guards stand at the gate; messengers and servants move quietly within.',
    ],
  },
  {
    id: 'merchant',
    name: 'Merchant Streets',
    kanji: '町人町',
    period: 'growing town quarter',
    x: 540,
    y: 340,
    zoom: 1.9,
    district: 'Merchant Quarter',
    summary:
      'Narrow frontages, deep storehouses and open shop floors. The town quarter is new and loud with ambition: rice merchants, dyers, potters, paper-sellers and timber dealers crowd the road towards the bridge.',
    notes: [
      'Norens and cloth awnings shade the open shop floors.',
      'Merchandise is displayed on boards at the threshold — bolts, pots, baskets, bundles.',
      'Storage floors and back yards carry the freight that the canal delivers.',
    ],
  },
  {
    id: 'sensoji',
    name: 'Senso-ji Temple',
    kanji: '浅草寺',
    period: 'ancient foundation, Edo precinct',
    x: 985,
    y: -770,
    zoom: 1.55,
    district: 'Asakusa',
    summary:
      'Long before the shogunate, Senso-ji stood here. The great hall, the pagoda and the approach belong to an older Japan; the Edo precinct around them is only just beginning to form.',
    notes: [
      'The pagoda and main hall are old — the surrounding town is not.',
      'A single broad gate, stone lanterns and an incense burner mark the approach.',
      'The approach is still sparse: a few small stalls, not the later market street.',
    ],
  },
  {
    id: 'kanda',
    name: 'Kanda Settlements',
    kanji: '神田',
    period: 'lanes, shrines and workshops',
    x: 430,
    y: -1180,
    zoom: 1.5,
    district: 'Kanda',
    summary:
      'Narrow lanes wind between small shrines, temples, tea houses and carpenter workshops. The land between the town and the fields is not empty — it is the connective tissue of Edo.',
    notes: [
      'Building scales change gradually from town row to farmstead.',
      'Small shrines sit at lane junctions, torii leaning slightly.',
      'Gardens, workshops and storage sheds share the same irregular plots.',
    ],
  },
  {
    id: 'countryside',
    name: 'Outer Plain',
    kanji: '郊外の平野',
    period: 'rice country and forest',
    x: 1450,
    y: 120,
    zoom: 0.72,
    district: 'Outer Landscape',
    summary:
      'Beyond the last street the world is paddy, pine and bamboo, threaded by streams and footbridges. Edo is a small, bright knot in a much older agricultural landscape.',
    notes: [
      'Irrigated paddies step down to the tidal flats.',
      'Village hamlets cluster around a single shrine or threshing floor.',
      'Cedar and pine forest closes the northern horizon.',
    ],
  },
];

/* ===================== BUILDING GENERATION ======================== */

/* ------------------------------------------------------------------ */
/*  house archetypes                                                   */
/* ------------------------------------------------------------------ */

/** An early-Edo street was not a row of identical stamps.  It held
 *  narrow wooden town-houses with a shop front below and a tiled roof
 *  above, long low ranges of terraced dwellings, tall plastered
 *  fire-proof store-houses, inns with a deep hipped roof, and the
 *  thatched huts of the poorer outskirts.  Each archetype has its own
 *  proportions, its own roof and its own frontage; mixing them is what
 *  makes a street read as a town.
 */
type Archetype = 'machiya' | 'nagaya' | 'kura' | 'hatago' | 'hut';

interface ArchetypeSpec {
  /** width along the street front */
  w: [number, number];
  /** depth into the block */
  d: [number, number];
  /** eave height */
  h: [number, number];
  /** roof rise */
  rise: [number, number];
  /** how far the eaves reach past the wall */
  over: [number, number];
  /** the roof shapes this archetype is likely to wear */
  roofs: Array<'kirizuma' | 'yosemune' | 'irimoya' | 'thatch'>;
  /** how often it occurs */
  weight: number;
  /** wall colour override */
  wall?: string;
  /** frontage extras added on top of the family's own */
  extras?: BuildingSpec['extras'];
}

const ARCHETYPES: Record<Archetype, ArchetypeSpec> = {
  machiya: {
    w: [6.5, 10.5],
    d: [9, 13],
    h: [25, 33],
    rise: [10, 14],
    over: [2.4, 3.4],
    roofs: ['kirizuma', 'kirizuma', 'yosemune'],
    weight: 4,
    wall: WALL.earth,
    extras: ['shopFront', 'noren', 'sign'],
  },
  nagaya: {
    w: [12, 19],
    d: [8, 11],
    h: [17, 22],
    rise: [7, 10],
    over: [2.8, 3.8],
    roofs: ['kirizuma', 'kirizuma', 'thatch'],
    weight: 3,
    wall: WALL.earth,
    extras: ['shopFront'],
  },
  kura: {
    w: [10, 15],
    d: [12, 17],
    h: [27, 35],
    rise: [13, 17],
    over: [3, 4.2],
    roofs: ['yosemune', 'yosemune', 'irimoya'],
    weight: 1.2,
    wall: '#CFC5AE',
    extras: [],
  },
  hatago: {
    w: [12, 17],
    d: [11, 15],
    h: [23, 29],
    rise: [13, 17],
    over: [3.4, 4.6],
    roofs: ['yosemune', 'irimoya'],
    weight: 1.5,
    wall: WALL.timber,
    extras: ['awning', 'lantern', 'sign'],
  },
  hut: {
    w: [5, 8.5],
    d: [5.5, 8],
    h: [13, 18],
    rise: [6, 9],
    over: [1.8, 2.6],
    roofs: ['thatch', 'kirizuma'],
    weight: 1.5,
    wall: WALL.earth,
    extras: ['garden'],
  },
};

const ARCHETYPE_KEYS = Object.keys(ARCHETYPES) as Archetype[];

function pickArchetype(rng: Rng, family: BuildingSpec['family']): Archetype {
  if (family === 'rural') return chance(rng, 0.62) ? 'hut' : 'nagaya';
  if (family === 'warehouse') return chance(rng, 0.55) ? 'kura' : 'hatago';
  if (family === 'samurai') return chance(rng, 0.5) ? 'nagaya' : 'machiya';
  /* the merchant quarter is the widest mix of all */
  const total = ARCHETYPE_KEYS.reduce((a, k) => a + ARCHETYPES[k].weight, 0);
  let r = rng() * total;
  for (const k of ARCHETYPE_KEYS) {
    r -= ARCHETYPES[k].weight;
    if (r <= 0) return k;
  }
  return 'machiya';
}

/** The roofs the town was actually roofed with.  Most were warm brown
 *  tile, bark or thatch; the cool grey and smoked black of fired tile
 *  appeared on the richer houses and the store-houses, so they are
 *  weighted down rather than spread evenly. */
const MERCHANT_ROOFS = [
  '#795B45',
  '#795B45',
  '#795B45',
  '#6B5A46',
  '#6B5A46',
  '#9C8560',
  '#7C6949',
  '#626563',
  '#44494A',
];

function makeHouse(rng: Rng, o: {
  id: string;
  x: number;
  y: number;
  rot: number;
  family: BuildingSpec['family'];
  extras?: BuildingSpec['extras'];
  quality?: number;
  kind?: Archetype;
  /** multiplier on the archetype's size */
  scale?: number;
  /** override the archetype's width range */
  w?: [number, number];
  d?: [number, number];
}): BuildingSpec {
  const kind = o.kind ?? pickArchetype(rng, o.family);
  const a = ARCHETYPES[kind];
  const s = o.scale ?? 1;
  const skin = FAMILY_SKIN[o.family];

  const w = rand(rng, o.w ? o.w[0] : a.w[0], o.w ? o.w[1] : a.w[1]) * s;
  const d = rand(rng, o.d ? o.d[0] : a.d[0], o.d ? o.d[1] : a.d[1]) * s;
  const over = Math.min(rand(rng, a.over[0], a.over[1]), w * 0.2, d * 0.2);

  /* A house is not a mast.  Keep its height within what its footprint
     can carry, and keep the roof from becoming a spire: a Japanese roof
     is steep, but it is never steeper than the walls are wide.  A good
     share of the stock is single-storey, which is what breaks a street
     of warehouses into a varied skyline rather than one wall. */
  const lowStorey = chance(rng, 0.24);
  const h = Math.min(
    rand(rng, a.h[0], a.h[1]) * (lowStorey ? 0.64 : 1),
    w * 2.35,
    (w + d) * 1.15,
  );
  const rise = Math.min(rand(rng, a.rise[0], a.rise[1]), (d / 2 + over) * 1.32);

  const roof = pick(rng, a.roofs);
  const roofColor =
    o.family === 'rural'
      ? chance(rng, 0.55)
        ? ROOF.thatch
        : ROOF.thatchDark
      : chance(rng, 0.3)
        ? shade(skin.roof, rand(rng, -12, 12))
        : shade(pick(rng, MERCHANT_ROOFS), rand(rng, -12, 12));

  const wallColor = shade(a.wall ?? skin.wall, rand(rng, -12, 7));

  const extras: Array<NonNullable<BuildingSpec['extras']>[number]> = [];
  if (o.extras) extras.push(...o.extras);
  if (a.extras) {
    /* the archetype's own frontage details, unless the caller has
       already asked for something at the same place */
    for (const e of a.extras) if (!extras.includes(e)) extras.push(e);
  }

  return {
    id: o.id,
    x: o.x,
    y: o.y,
    w,
    d,
    rot: o.rot,
    h,
    roof,
    roofColor,
    wallColor,
    woodColor: shade(skin.wood, rand(rng, -9, 9)),
    family: o.family,
    ridgeAlong: 'x',
    rise,
    overhang: over,
    quality: o.quality ?? rand(rng, 0.3, 0.75),
    extras: extras.length ? extras : undefined,
  };
}

interface RowOpts {
  t0: number;
  t1: number;
  side: 1 | -1;
  spacing: number;
  jitter?: number;
  setback?: number;
  seed: number;
  family: 'merchant' | 'samurai' | 'temple' | 'rural' | 'warehouse';
  w?: [number, number];
  d?: [number, number];
  rotOffset?: number;
  extras?: BuildingSpec['extras'];
  quality?: number;
  gap?: number;
  /** number of rows back from the street */
  rows?: number;
  /** depth of each row beyond the first */
  rowGap?: number;
}

function pathPointAt(path: Pt[], dist: number) {
  let acc = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const seg = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6;
    if (acc + seg >= dist) {
      const t = (dist - acc) / seg;
      return {
        p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        dir: { x: (b.x - a.x) / seg, y: (b.y - a.y) / seg },
      };
    }
    acc += seg;
  }
  const n = path.length - 1;
  const a = path[n - 1];
  const b = path[n];
  return { p: b, dir: { x: b.x - a.x, y: b.y - a.y } };
}

/** place a row of buildings alongside a path
 *
 *  A real street is not a picket fence.  The frontage is broken into
 *  blocks by alleys and vacant plots; the houses differ in width, depth
 *  and height; some stand a little forward of their neighbours and some
 *  are set back behind a yard.  That irregularity is what makes the
 *  merchant quarter read as a town rather than a wall.
 */
function rowAlong(idPrefix: string, path: Pt[], o: RowOpts): BuildingSpec[] {
  const rng = mulberry32(o.seed);
  const total = polyLength(path);
  const start = o.t0 * total;
  const end = o.t1 * total;
  const out: BuildingSpec[] = [];
  let d = start;
  let i = 0;
  const rowCount = o.rows ?? 1;
  const rowGap = o.rowGap ?? 6;
  const temple = o.family === 'temple';

  /* the street is laid out in blocks; between them run narrow alleys */
  let blockLeft = randInt(rng, 2, 6);

  while (d < end) {
    const { p: at, dir } = pathPointAt(path, d);
    const nx = -dir.y;
    const ny = dir.x;

    /* ---- a vacant plot: a garden, a yard, or a plot being cleared ---- */
    const vacant = !temple && chance(rng, 0.14);
    const gap = o.gap ?? rand(rng, 1.5, 5);
    const rot = Math.atan2(dir.y, dir.x) + (o.rotOffset ?? 0) + rand(rng, -0.05, 0.05);

    if (!vacant) {
      /* every house sits a little forward or back of the datum line */
      for (let r = 0; r < rowCount; r++) {
        /* the back row is staggered and set further from the street */
        const rowJitter = r === 0 ? 0 : rand(rng, -6, 6);
        const kind = pickArchetype(rng, o.family);
        const a = ARCHETYPES[kind];
        const w = rand(rng, o.w ? o.w[0] : a.w[0], o.w ? o.w[1] : a.w[1]);
        const dep = rand(rng, o.d ? o.d[0] : a.d[0], o.d ? o.d[1] : a.d[1]);
        const setback = (o.setback ?? 1.2) + dep / 2;
        const push =
          rowGap +
          (r > 0 ? dep : 0) +
          r * (Math.max(o.d?.[1] ?? a.d[1], dep) + rowGap) +
          rowJitter;
        const cx = at.x + nx * o.side * (setback + push) + rand(rng, -1.6, 1.6);
        const cy = at.y + ny * o.side * (setback + push) + rand(rng, -1.6, 1.6);

        if (temple) {
          out.push({
            id: `${idPrefix}-${i++}`,
            x: cx,
            y: cy,
            w,
            d: dep,
            rot,
            h: 30,
            roof: 'irimoya',
            roofColor: ROOF.charcoal,
            wallColor: WALL.agedWhite,
            woodColor: WOOD.cedar,
            family: o.family,
            ridgeAlong: 'x',
            rise: 22,
            overhang: 6,
            quality: o.quality ?? rand(rng, 0.3, 0.7),
            extras: o.extras,
          });
          continue;
        }

        out.push(
          makeHouse(rng, {
            id: `${idPrefix}-${i++}`,
            x: cx,
            y: cy,
            rot,
            family: o.family,
            extras: o.extras,
            quality: o.quality,
            kind,
            w: [w, w],
            d: [dep, dep],
          }),
        );
      }
    }

    /* ---- advance along the street ---- */
    const front = out.length ? out[out.length - 1].w : 10;
    const step = vacant ? rand(rng, 9, 17) : front * rand(rng, 1.04, 1.24) + gap + rand(rng, 0, o.jitter ?? 5);
    d += step;

    /* ---- an alley between blocks ---- */
    blockLeft -= 1;
    if (blockLeft <= 0) {
      blockLeft = randInt(rng, 3, 7);
      if (!temple && chance(rng, 0.8)) d += rand(rng, 5, 15);
    }
  }
  return out;
}
/** a free-standing compound: hall + gate + fence + garden */
function compound(
  id: string,
  x: number,
  y: number,
  rot: number,
  rank: 'small' | 'mid' | 'great',
  seed: number,
): { buildings: BuildingSpec[]; trees: TreeSpec[]; gate: { x: number; y: number } } {
  const rng = mulberry32(seed);
  const skin = FAMILY_SKIN.samurai;
  const buildings: BuildingSpec[] = [];
  const trees: TreeSpec[] = [];
  const s = rank === 'small' ? 0.8 : rank === 'mid' ? 1 : 1.35;
  const hallW = 36 * s;
  const hallD = 23 * s;
  const hallH = 30 + (rank === 'great' ? 8 : 0);

  const hall = {
    id: `${id}-hall`,
    x,
    y,
    w: hallW,
    d: hallD,
    rot,
    h: hallH,
    roof: (rank === 'great' ? 'irimoya' : 'yosemune') as BuildingSpec['roof'],
    roofColor: ROOF.gray,
    wallColor: skin.wall,
    woodColor: skin.wood,
    family: 'samurai' as const,
    ridgeAlong: 'x' as const,
    rise: 16 + (rank === 'great' ? 9 : 0),
    overhang: 5,
    quality: 0.95,
    extras: ['veranda', 'shoji', 'garden'] as BuildingSpec['extras'],
  };
  buildings.push(hall);

  // wing hall
  if (rank !== 'small') {
    const off = hallD * 0.62 + 24 * s;
    buildings.push({
      id: `${id}-wing`,
      x: x + Math.cos(rot + Math.PI / 2) * off,
      y: y + Math.sin(rot + Math.PI / 2) * off,
      w: hallW * 0.52,
      d: 16 * s,
      rot,
      h: 25,
      roof: 'kirizuma',
      roofColor: ROOF.gray,
      wallColor: skin.wall,
      woodColor: skin.wood,
      family: 'samurai',
      ridgeAlong: 'x',
      rise: 12,
      overhang: 4.2,
      quality: 0.75,
      extras: ['veranda', 'shoji'],
    });
  }
  // gate
  const gateDist = hallD * 0.62 + 38 * s;
  const gx = x + Math.cos(rot - Math.PI / 2) * gateDist;
  const gy = y + Math.sin(rot - Math.PI / 2) * gateDist;
  buildings.push({
    id: `${id}-gate`,
    x: gx,
    y: gy,
    w: 13,
    d: 8,
    rot,
    h: 19,
    roof: 'yosemune',
    roofColor: ROOF.gray,
    wallColor: WALL.earth,
    woodColor: WOOD.oak,
    family: 'samurai',
    ridgeAlong: 'x',
    rise: 9,
    overhang: 3.6,
    quality: 0.9,
    extras: ['lantern'],
  });

  // garden
  const pondDist = -hallD * 0.62 - 26 * s;
  const px = x + Math.cos(rot - Math.PI / 2) * pondDist;
  const py = y + Math.sin(rot - Math.PI / 2) * pondDist;
  trees.push({
    id: `${id}-pine1`,
    x: px - 20 * s,
    y: py + 6,
    kind: 'pine',
    scale: rand(rng, 1.25, 1.6),
    rot,
  });
  trees.push({
    id: `${id}-pine2`,
    x: px + 15 * s,
    y: py - 18 * s,
    kind: 'pine',
    scale: rand(rng, 1.15, 1.5),
    rot,
  });
  trees.push({
    id: `${id}-maple`,
    x: px + 27 * s,
    y: py + 15 * s,
    kind: 'maple',
    scale: rand(rng, 1.1, 1.35),
    rot,
  });
  trees.push({
    id: `${id}-bamboo`,
    x: px - 31 * s,
    y: py - 15 * s,
    kind: 'bamboo',
    scale: rand(rng, 0.95, 1.2),
    rot,
    count: randInt(rng, 5, 9),
  });

  return { buildings, trees, gate: { x: gx, y: gy } };
}

/* --------------------------- the castle --------------------------- */

function castleStructures(): { buildings: BuildingSpec[]; walls: WallSpec[]; trees: TreeSpec[] } {
  const rng = mulberry32(1603);
  const buildings: BuildingSpec[] = [];
  const walls: WallSpec[] = [];
  const trees: TreeSpec[] = [];
  const Z = CASTLE_PLATEAU_Z;

  const put = (b: Omit<BuildingSpec, 'depth'> & { depth?: number }) => {
    buildings.push({ ...b, depth: Z } as BuildingSpec);
  };

  // The great residence (seiden) — irimoya roofed, no keep.
  put({
    id: 'castle-seiden',
    x: -430,
    y: -430,
    w: 132,
    d: 78,
    rot: 0,
    h: 42,
    roof: 'irimoya',
    roofColor: ROOF.charcoal,
    wallColor: WALL.agedWhite,
    woodColor: WOOD.cedar,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 34,
    overhang: 10,
    quality: 1,
    extras: ['veranda', 'shoji', 'finial', 'garden'],
  });
  // eastern wing of the residence
  put({
    id: 'castle-seiden-wing',
    x: -240,
    y: -455,
    w: 78,
    d: 54,
    rot: 0,
    h: 34,
    roof: 'yosemune',
    roofColor: ROOF.charcoal,
    wallColor: WALL.plaster,
    woodColor: WOOD.cedar,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 23,
    overhang: 8,
    quality: 0.95,
    extras: ['veranda', 'shoji'],
  });
  // under construction — the new great hall, scaffolding and all
  put({
    id: 'castle-construction',
    x: -600,
    y: -500,
    w: 92,
    d: 54,
    rot: -0.06,
    h: 30,
    roof: 'kirizuma',
    roofColor: ROOF.tileDark,
    wallColor: WALL.earth,
    woodColor: WOOD.cedar,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 24,
    overhang: 7,
    quality: 1,
    extras: ['scaffold'],
  });
  // administrative range
  put({
    id: 'castle-office',
    x: -700,
    y: -300,
    w: 84,
    d: 46,
    rot: 0.12,
    h: 30,
    roof: 'kirizuma',
    roofColor: ROOF.charcoal,
    wallColor: WALL.plaster,
    woodColor: WOOD.cedar,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 20,
    overhang: 7,
    quality: 0.9,
    extras: ['veranda', 'shoji', 'banner'],
  });
  // armoury / storehouse
  put({
    id: 'castle-armoury',
    x: -620,
    y: -180,
    w: 62,
    d: 38,
    rot: 0.05,
    h: 26,
    roof: 'yosemune',
    roofColor: ROOF.gray,
    wallColor: WALL.earth,
    woodColor: WOOD.weathered,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 17,
    overhang: 5.5,
    quality: 0.8,
    extras: ['crates'],
  });
  // stable
  put({
    id: 'castle-stable',
    x: -340,
    y: -190,
    w: 54,
    d: 32,
    rot: -0.1,
    h: 22,
    roof: 'thatch',
    roofColor: ROOF.thatch,
    wallColor: WALL.earth,
    woodColor: WOOD.weathered,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 14,
    overhang: 5,
    quality: 0.7,
    extras: ['crates'],
  });
  // gatehouse — the great gate towards the canal
  put({
    id: 'castle-gate',
    x: -8,
    y: -232,
    w: 46,
    d: 26,
    rot: -0.35,
    h: 34,
    roof: 'irimoya',
    roofColor: ROOF.charcoal,
    wallColor: WALL.plaster,
    woodColor: WOOD.oak,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 26,
    overhang: 9,
    quality: 1,
    extras: ['veranda', 'lantern', 'banner'],
  });
  // smaller guards' gates
  put({
    id: 'castle-gate-w',
    x: -700,
    y: -660,
    w: 30,
    d: 20,
    rot: 0.18,
    h: 24,
    roof: 'yosemune',
    roofColor: ROOF.charcoal,
    wallColor: WALL.plaster,
    woodColor: WOOD.oak,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 17,
    overhang: 6,
    quality: 0.8,
  });
  put({
    id: 'castle-gate-n',
    x: -250,
    y: -716,
    w: 30,
    d: 20,
    rot: -0.1,
    h: 24,
    roof: 'yosemune',
    roofColor: ROOF.charcoal,
    wallColor: WALL.plaster,
    woodColor: WOOD.oak,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 17,
    overhang: 6,
    quality: 0.8,
  });
  // watch houses on the walls
  const yagura: Array<[number, number, number]> = [
    [-762, -646, 0.35],
    [-16, -596, -0.5],
    [22, -372, -0.6],
    [-56, -196, -0.35],
    [-330, -122, 0.1],
    [-760, -256, 0.8],
  ];
  for (let i = 0; i < yagura.length; i++) {
    const [yx, yy, yr] = yagura[i];
    put({
      id: `castle-yagura-${i}`,
      x: yx,
      y: yy,
      w: 26,
      d: 21,
      rot: yr,
      h: 30,
      roof: 'yosemune',
      roofColor: ROOF.charcoal,
      wallColor: WALL.agedWhite,
      woodColor: WOOD.oak,
      family: 'castle',
      ridgeAlong: 'x',
      rise: 22,
      overhang: 7,
      quality: 0.85,
      extras: ['shoji'],
    });
  }
  // stores and workshops inside the bailey
  put({
    id: 'castle-store-a',
    x: -120,
    y: -470,
    w: 46,
    d: 30,
    rot: 0.08,
    h: 22,
    roof: 'kirizuma',
    roofColor: ROOF.brown,
    wallColor: WALL.earth,
    woodColor: WOOD.weathered,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 13,
    overhang: 4.4,
    quality: 0.6,
    extras: ['crates'],
  });
  put({
    id: 'castle-store-b',
    x: -170,
    y: -360,
    w: 40,
    d: 27,
    rot: -0.05,
    h: 21,
    roof: 'thatch',
    roofColor: ROOF.thatch,
    wallColor: WALL.earth,
    woodColor: WOOD.weathered,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 12,
    overhang: 4.2,
    quality: 0.55,
    extras: ['crates'],
  });
  put({
    id: 'castle-workshop',
    x: -520,
    y: -620,
    w: 40,
    d: 27,
    rot: 0.2,
    h: 21,
    roof: 'thatch',
    roofColor: ROOF.thatch,
    wallColor: WALL.earth,
    woodColor: WOOD.weathered,
    family: 'castle',
    ridgeAlong: 'x',
    rise: 12,
    overhang: 4.2,
    quality: 0.55,
    extras: ['crates', 'scaffold'],
  });

  // ramparts: the earthen banks around the inner bailey
  walls.push({ id: 'castle-rampart', pts: CASTLE_INNER, height: Z, kind: 'stone' });

  // a few pines on the inner slope
  for (let i = 0; i < 12; i++) {
    trees.push({
      id: `castle-pine-${i}`,
      x: rand(rng, -780, 20),
      y: rand(rng, -700, -180),
      kind: 'pine',
      scale: rand(rng, 0.8, 1.2),
      rot: rand(rng, 0, 6.28),
    });
  }
  return { buildings, walls, trees };
}

/** shortest distance from a point to a polyline */
function distToPolyline(px: number, py: number, line: Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy || 1e-6;
    let t = ((px - a.x) * dx + (py - a.y) * dy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = a.x + dx * t;
    const qy = a.y + dy * t;
    const d = Math.hypot(px - qx, py - qy);
    if (d < best) best = d;
  }
  return best;
}

/** distance from a point to the edge of a closed polygon */
function distToPolygon(px: number, py: number, poly: Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy || 1e-6;
    let t = ((px - a.x) * dx + (py - a.y) * dy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
    if (d < best) best = d;
  }
  return best;
}

/* ------------------------------------------------------------------ */
/*  town interior                                                      */
/* ------------------------------------------------------------------ */

/** fill the blocks between the streets with the small houses, workshops
 *  and garden plots that made up the rest of a working town */
function fillTownInterior(
  buildings: BuildingSpec[],
  trees: TreeSpec[],
  compounds: Array<[number, number]>,
): void {
  const rng = mulberry32(7373);
  const roads = ROADS.map((r) => r.pts);
  const waters = [NIHONBASHI_RIVER, DOSANBORI, SUMIDA];

  /* a coarse grid of occupied plots, so new houses keep clear of old */
  const CELL = 48;
  const grid = new Map<string, number[][]>();
  const occupied = (x: number, y: number, r: number) => {
    const gx = Math.floor(x / CELL);
    const gy = Math.floor(y / CELL);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const list = grid.get(`${gx + i}:${gy + j}`);
        if (!list) continue;
        for (const p of list) {
          if (Math.hypot(p[0] - x, p[1] - y) < r) return true;
        }
      }
    }
    return false;
  };
  const claim = (x: number, y: number) => {
    const k = `${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`;
    const list = grid.get(k);
    if (list) list.push([x, y]);
    else grid.set(k, [[x, y]]);
  };
  for (const b of buildings) claim(b.x, b.y);

  /* the inhabited quarters, as rectangles with a local character */
  const zones: Array<{
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    family: BuildingSpec['family'];
    pitch: number;
  }> = [
    { x0: -620, x1: 1020, y0: -240, y1: 660, family: 'merchant', pitch: 38 },
    { x0: -1480, x1: 260, y0: -1240, y1: -260, family: 'samurai', pitch: 50 },
    { x0: 220, x1: 1120, y0: -1420, y1: -460, family: 'rural', pitch: 54 },
    { x0: -560, x1: 780, y0: -760, y1: -240, family: 'warehouse', pitch: 46 },
  ];

  const castleC = centroid(CASTLE_OUTER);
  let n = 0;

  for (const z of zones) {
    for (let y = z.y0; y <= z.y1; y += z.pitch) {
      for (let x = z.x0; x <= z.x1; x += z.pitch) {
        /* a jittered lattice — the plots are not on a perfect grid */
        const px = x + rand(rng, -z.pitch * 0.32, z.pitch * 0.32);
        const py = y + rand(rng, -z.pitch * 0.32, z.pitch * 0.32);

        /* keep clear of the streets, the water and the castle */
        let ok = true;
        for (const r of roads) {
          if (distToPolyline(px, py, r) < 54) {
            ok = false;
            break;
          }
        }
        if (ok) {
          for (const w of waters) {
            if (distToPolyline(px, py, w) < 66) {
              ok = false;
              break;
            }
          }
        }
        if (ok && distToPolygon(px, py, CASTLE_OUTER) < 90) ok = false;
        if (ok && Math.hypot(px - castleC.x, py - castleC.y) < 300) ok = false;
        if (ok) {
          for (const [cx, cy] of compounds) {
            if (Math.hypot(px - cx, py - cy) < 92) {
              ok = false;
              break;
            }
          }
        }
        if (!ok) continue;
        if (occupied(px, py, 21)) continue;
        /* the town is not evenly filled: houses gather in blocks and
           leave open ground between them */
        const clump =
          Math.sin(px * 0.043) * Math.cos(py * 0.037) +
          0.6 * Math.sin((px + py) * 0.019) +
          0.4 * Math.cos((px - py) * 0.027);
        if (clump < 0.12) continue;
        if (!chance(rng, 0.74 + clump * 0.2)) {
          /* a vacant plot — a kitchen garden, an orchard or a yard */
          const nTrees = 1 + (chance(rng, 0.45) ? 1 : 0);
          for (let t = 0; t < nTrees; t++) {
            trees.push({
              id: `infill-garden-${n++}`,
              x: px + rand(rng, -12, 12),
              y: py + rand(rng, -12, 12),
              kind: chance(rng, 0.5) ? 'broadleaf' : 'pine',
              scale: rand(rng, 0.8, 1.4),
              rot: rand(rng, 0, 6.28),
            });
          }
          continue;
        }

        /* the plot faces the nearest street */
        let bestRot = 0;
        let bestD = Infinity;
        for (const r of roads) {
          for (let i = 0; i < r.length - 1; i++) {
            const a = r[i];
            const b = r[i + 1];
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            const d = Math.hypot(px - mx, py - my);
            if (d < bestD) {
              bestD = d;
              bestRot = Math.atan2(b.y - a.y, b.x - a.x);
            }
          }
        }

        const w = rand(rng, 7, 12);
        const d = rand(rng, 7, 11);
        buildings.push(
          makeHouse(rng, {
            id: `infill-${n++}`,
            x: px,
            y: py,
            rot: bestRot + rand(rng, -0.09, 0.09),
            family: z.family,
            quality: rand(rng, 0.25, 0.6),
            w: [w, w],
            d: [d, d],
            extras: chance(rng, 0.14) ? ['garden'] : undefined,
          }),
        );
        claim(px, py);
      }
    }
  }
}

/* -------------------------- assembly ------------------------------ */

function buildWorld() {
  const buildings: BuildingSpec[] = [];
  const trees: TreeSpec[] = [];
  const fields: FieldSpec[] = [];
  const walls: WallSpec[] = [];

  const castle = castleStructures();
  buildings.push(...castle.buildings);
  walls.push(...castle.walls);
  trees.push(...castle.trees);

  /* ---------- merchant quarter along the north bank of the river ---------- */
  buildings.push(
    ...rowAlong('m-bridge-w', NIHONBASHI_RIVER, {
      t0: 0.565,
      t1: 0.685,
      side: -1,
      spacing: 18,
      seed: 11,
      family: 'merchant',
      w: [9, 15],
      d: [9, 14],
      quality: 0.95,
      rows: 2,
      rowGap: 4,
      extras: ['shopFront', 'noren', 'sign'],
    }),
  );
  buildings.push(
    ...rowAlong('m-bridge-e', NIHONBASHI_RIVER, {
      t0: 0.565,
      t1: 0.705,
      side: 1,
      spacing: 18,
      seed: 12,
      family: 'merchant',
      w: [9, 15],
      d: [9, 14],
      quality: 0.95,
      rows: 2,
      rowGap: 4,
      extras: ['shopFront', 'noren', 'sign', 'awning'],
    }),
  );
  buildings.push(
    ...rowAlong('m-town', NIHONBASHI_RIVER, {
      t0: 0.38,
      t1: 0.565,
      side: -1,
      spacing: 17,
      seed: 13,
      family: 'merchant',
      w: [9, 14],
      d: [9, 13],
      quality: 0.6,
      rows: 2,
      rowGap: 5,
      extras: ['shopFront', 'noren'],
    }),
  );
  buildings.push(
    ...rowAlong('m-east', NIHONBASHI_RIVER, {
      t0: 0.705,
      t1: 0.835,
      side: -1,
      spacing: 19,
      seed: 14,
      family: 'merchant',
      w: [9, 14],
      d: [9, 13],
      quality: 0.65,
      extras: ['shopFront', 'sign'],
    }),
  );
  buildings.push(
    ...rowAlong('m-southbank', NIHONBASHI_RIVER, {
      t0: 0.59,
      t1: 0.76,
      side: 1,
      spacing: 20,
      seed: 15,
      family: 'warehouse',
      w: [11, 17],
      d: [11, 16],
      quality: 0.6,
      extras: ['crates'],
    }),
  );

  /* ---------- the Tokaido route out of the bridge ---------- */
  const tokaido = ROADS[0].pts;
  buildings.push(
    ...rowAlong('m-tokaido', tokaido, {
      t0: 0.03,
      t1: 0.42,
      side: 1,
      spacing: 19,
      seed: 21,
      family: 'merchant',
      w: [9, 14],
      d: [9, 14],
      quality: 0.7,
      rows: 2,
      rowGap: 5,
      extras: ['shopFront', 'noren', 'sign'],
    }),
  );
  buildings.push(
    ...rowAlong('m-tokaido2', tokaido, {
      t0: 0.06,
      t1: 0.36,
      side: -1,
      spacing: 21,
      seed: 22,
      family: 'merchant',
      w: [8, 13],
      d: [8, 13],
      quality: 0.55,
      extras: ['shopFront'],
    }),
  );

  /* ---------- Dōsan-bori canal: warehouses and workshops ---------- */
  buildings.push(
    ...rowAlong('m-canal-w', DOSANBORI, {
      t0: 0.06,
      t1: 0.47,
      side: -1,
      spacing: 20,
      seed: 31,
      family: 'warehouse',
      w: [11, 17],
      d: [10, 14],
      quality: 0.8,
      extras: ['crates'],
    }),
  );
  buildings.push(
    ...rowAlong('m-canal-e', DOSANBORI, {
      t0: 0.08,
      t1: 0.47,
      side: 1,
      spacing: 20,
      seed: 32,
      family: 'merchant',
      w: [9, 14],
      d: [9, 13],
      quality: 0.75,
      extras: ['shopFront', 'awning', 'sign'],
    }),
  );

  /* ---------- east market lane ---------- */
  buildings.push(
    ...rowAlong('m-market', ROADS[8].pts, {
      t0: 0.06,
      t1: 0.62,
      side: 1,
      spacing: 18,
      seed: 41,
      family: 'merchant',
      w: [9, 14],
      d: [9, 13],
      quality: 0.8,
      rows: 2,
      rowGap: 5,
      extras: ['shopFront', 'noren', 'awning', 'sign'],
    }),
  );
  buildings.push(
    ...rowAlong('m-market2', ROADS[8].pts, {
      t0: 0.1,
      t1: 0.52,
      side: -1,
      spacing: 21,
      seed: 42,
      family: 'merchant',
      w: [8, 13],
      d: [8, 12],
      quality: 0.5,
      extras: ['shopFront'],
    }),
  );
  /* ---------- the road along the south bank and the western approach ---------- */
  buildings.push(
    ...rowAlong('m-west', ROADS[11].pts, {
      t0: 0.2,
      t1: 0.72,
      side: 1,
      spacing: 24,
      seed: 43,
      family: 'rural',
      w: [12, 19],
      d: [11, 16],
      quality: 0.4,
      extras: ['garden'],
    }),
  );

  /* ---------- samurai compounds ---------- */
  const samuraiSpecs: Array<[string, number, number, number, 'small' | 'mid' | 'great']> = [
    ['s1', -1150, -430, 0.08, 'great'],
    ['s2', -1050, -180, -0.12, 'mid'],
    ['s3', -880, -80, 0.25, 'mid'],
    ['s4', -620, 90, 0.0, 'small'],
    ['s5', -350, 140, -0.2, 'small'],
    ['s6', -60, 250, 0.1, 'mid'],
    ['s7', 300, -190, 0.05, 'mid'],
    ['s8', 430, -420, -0.08, 'great'],
    ['s9', 520, -600, 0.12, 'mid'],
    ['s10', 120, -520, -0.04, 'mid'],
    ['s11', -240, -560, 0.06, 'small'],
    ['s12', -900, -640, 0.18, 'great'],
    ['s13', -560, -830, -0.1, 'mid'],
    ['s14', -120, -880, 0.03, 'small'],
    ['s15', 260, -900, -0.14, 'mid'],
    ['s16', 620, -280, 0.22, 'small'],
    ['s17', 760, -110, 0.0, 'mid'],
    ['s18', 900, -380, -0.06, 'small'],
    ['s19', 120, -1160, 0.14, 'mid'],
    ['s20', 700, -980, -0.16, 'small'],
    ['s21', -760, -1050, 0.09, 'mid'],
    ['s22', -1300, -780, -0.05, 'small'],
    ['s23', 1000, -560, 0.11, 'mid'],
    ['s24', -1500, -300, 0.16, 'mid'],
    ['s25', 300, -380, -0.12, 'small'],
    ['s26', -380, -300, 0.04, 'small'],
  ];
  samuraiSpecs.forEach(([id, x, y, rot, rank], i) => {
    const c = compound(id, x, y, rot, rank, 900 + i * 13);
    buildings.push(...c.buildings);
    trees.push(...c.trees);
  });

  /* ---------- the rest of the town: blocks, workshops, gardens ---------- */
  fillTownInterior(
    buildings,
    trees,
    samuraiSpecs.map(([, x, y]) => [x, y] as [number, number]),
  );

  /* ---------- Asakusa / Senso-ji precinct ---------- */
  const sensoBuildings: BuildingSpec[] = [
    {
      id: 'senso-honden',
      x: 985,
      y: -790,
      w: 104,
      d: 66,
      rot: 0.04,
      h: 40,
      roof: 'irimoya',
      roofColor: ROOF.charcoal,
      wallColor: WALL.agedWhite,
      woodColor: ACCENT.vermilion,
      family: 'temple',
      ridgeAlong: 'x',
      rise: 40,
      overhang: 14,
      quality: 1,
      extras: ['veranda', 'shoji', 'finial', 'lantern'],
    },
    {
      id: 'senso-hodo',
      x: 1065,
      y: -880,
      w: 66,
      d: 44,
      rot: 0.04,
      h: 34,
      roof: 'kirizuma',
      roofColor: ROOF.charcoal,
      wallColor: WALL.agedWhite,
      woodColor: ACCENT.vermilion,
      family: 'temple',
      ridgeAlong: 'x',
      rise: 30,
      overhang: 12,
      quality: 0.95,
      extras: ['veranda', 'shoji', 'finial'],
    },
    {
      id: 'senso-treasury',
      x: 900,
      y: -880,
      w: 46,
      d: 34,
      rot: 0.04,
      h: 28,
      roof: 'yosemune',
      roofColor: ROOF.charcoal,
      wallColor: WALL.agedWhite,
      woodColor: WOOD.oak,
      family: 'temple',
      ridgeAlong: 'x',
      rise: 24,
      overhang: 10,
      quality: 0.85,
      extras: ['veranda'],
    },
    {
      id: 'senso-office',
      x: 890,
      y: -700,
      w: 40,
      d: 28,
      rot: 0.04,
      h: 22,
      roof: 'kirizuma',
      roofColor: ROOF.brown,
      wallColor: WALL.earth,
      woodColor: WOOD.weathered,
      family: 'temple',
      ridgeAlong: 'x',
      rise: 16,
      overhang: 6,
      quality: 0.6,
      extras: ['crates'],
    },
  ];
  buildings.push(...sensoBuildings);
  // small dwellings around the precinct
  buildings.push(
    ...rowAlong('senso-row', [
      { x: 930, y: -640 },
      { x: 900, y: -560 },
      { x: 880, y: -480 },
    ], {
      t0: 0.05,
      t1: 0.9,
      side: 1,
      spacing: 22,
      seed: 51,
      family: 'temple',
      w: [11, 17],
      d: [10, 14],
      quality: 0.5,
      extras: ['veranda'],
    }),
  );

  /* ---------- Kanda lanes and workshops ---------- */
  const kandaLanes: Pt[][] = [
    [
      { x: 520, y: -420 },
      { x: 420, y: -620 },
      { x: 380, y: -860 },
    ],
    [
      { x: 380, y: -860 },
      { x: 300, y: -1120 },
      { x: 220, y: -1420 },
    ],
    [
      { x: 420, y: -620 },
      { x: 240, y: -700 },
      { x: 60, y: -780 },
    ],
    [
      { x: 60, y: -780 },
      { x: -60, y: -940 },
      { x: -180, y: -1080 },
    ],
  ];
  kandaLanes.forEach((lane, i) => {
    buildings.push(
      ...rowAlong(`kanda-${i}`, lane, {
        t0: 0.05,
        t1: 0.92,
        side: i % 2 === 0 ? 1 : -1,
        spacing: 22,
        seed: 61 + i * 7,
        family: i % 3 === 0 ? 'rural' : 'merchant',
        w: [9, 15],
        d: [9, 14],
        quality: 0.45,
        extras: ['shopFront', 'garden'],
      }),
    );
    buildings.push(
      ...rowAlong(`kanda-b-${i}`, lane, {
        t0: 0.1,
        t1: 0.88,
        side: i % 2 === 0 ? -1 : 1,
        spacing: 26,
        seed: 71 + i * 7,
        family: 'rural',
        w: [11, 17],
        d: [10, 15],
        quality: 0.35,
        extras: ['garden'],
      }),
    );
  });

  /* ---------- rural hamlets ---------- */
  const villages: Array<[number, number]> = [
    [1600, -420],
    [1760, -120],
    [1520, 120],
    [1640, 620],
    [1200, 960],
    [900, 1180],
    [420, 1320],
    [-220, 1280],
    [-780, 1180],
    [-1320, 980],
    [-1500, 640],
    [-1600, 120],
    [-1300, -1180],
    [-700, -1400],
    [-100, -1560],
    [520, -1460],
    [1020, -1280],
    [1380, -880],
  ];
  villages.forEach(([vx, vy], vi) => {
    const vrng = mulberry32(300 + vi * 17);
    const n = randInt(vrng, 3, 6);
    for (let i = 0; i < n; i++) {
      const a = rand(vrng, 0, Math.PI * 2);
      const r = rand(vrng, 8, 52);
      const bx = vx + Math.cos(a) * r;
      const by = vy + Math.sin(a) * r;
      buildings.push({
        id: `v-${vi}-${i}`,
        x: bx,
        y: by,
        w: rand(vrng, 15, 25),
        d: rand(vrng, 12, 19),
        rot: rand(vrng, -0.3, 0.3),
        h: rand(vrng, 19, 24),
        roof: 'thatch',
        roofColor: ROOF.thatch,
        wallColor: WALL.earth,
        woodColor: WOOD.weathered,
        family: 'rural',
        ridgeAlong: 'x',
        rise: rand(vrng, 13, 18),
        overhang: rand(vrng, 3.4, 5),
        quality: rand(vrng, 0.3, 0.65),
        extras: ['garden', 'crates'],
      });
    }
    // rice store
    buildings.push({
      id: `v-${vi}-store`,
      x: vx + 40,
      y: vy + 34,
      w: 17,
      d: 13,
      rot: 0.2,
      h: 21,
      roof: 'thatch',
      roofColor: ROOF.thatchDark,
      wallColor: WALL.earth,
      woodColor: WOOD.weathered,
      family: 'rural',
      ridgeAlong: 'x',
      rise: 13,
      overhang: 4,
      quality: 0.4,
    });
    trees.push({
      id: `v-${vi}-tree`,
      x: vx - 46,
      y: vy + 20,
      kind: chance(vrng, 0.5) ? 'broadleaf' : 'pine',
      scale: rand(vrng, 1.2, 1.8),
      rot: rand(vrng, 0, 6.28),
    });
  });

  /* ---------- paddy fields ----------
     Fields are laid out like a real patchwork: no two plots overlap,
     because a bund cannot run through the middle of a neighbour.  Each
     cluster is sampled in a disc and a candidate is rejected if it
     would collide with a plot already placed, anywhere on the map. */
  const fieldRng = mulberry32(5150);
  const fieldCentres: Array<[number, number, number]> = [
    [1500, 300, 90],
    [1750, 420, 80],
    [1400, 780, 70],
    [1000, 980, 60],
    [600, 1180, 55],
    [100, 1300, 50],
    [-450, 1240, 45],
    [-1000, 1080, 40],
    [1650, -600, 60],
    [1300, -1000, 50],
    [1900, -260, 55],
    [-900, -1250, 35],
    [-400, -1480, 30],
    [300, -1560, 30],
    [700, -1400, 35],
    [450, -1080, 30],
    [-700, -950, 30],
  ];
  const placedFields: Array<{ x: number; y: number; w: number; d: number }> = [];
  const castleC = centroid(CASTLE_OUTER);
  const tooClose = (x: number, y: number, w: number, d: number) => {
    /* no plot may be built on the castle or its moat */
    if (Math.hypot(x - castleC.x, y - castleC.y) < 560) return true;
    /* nor in the river or the canal */
    if (distToPolyline(x, y, NIHONBASHI_RIVER) < 150) return true;
    if (distToPolyline(x, y, DOSANBORI) < 110) return true;
    if (distToPolyline(x, y, SUMIDA) < 140) return true;
    /* nor through the middle of the town, where the ground is already
       spoken for by roofs, yards and gardens */
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (Math.abs(b.x - x) < b.w * 0.6 + w * 0.45 && Math.abs(b.y - y) < b.d * 0.6 + d * 0.45) {
        return true;
      }
    }
    /* nor across another plot */
    for (let i = 0; i < placedFields.length; i++) {
      const p = placedFields[i];
      if (
        Math.abs(p.x - x) < (p.w + w) / 2 + 11 &&
        Math.abs(p.y - y) < (p.d + d) / 2 + 11
      ) {
        return true;
      }
    }
    return false;
  };
  for (let i = 0; i < fieldCentres.length; i++) {
    const [cx, cy, count] = fieldCentres[i];
    let made = 0;
    for (let attempt = 0; attempt < count * 90 && made < count; attempt++) {
      const a = rand(fieldRng, 0, Math.PI * 2);
      const r = 330 * Math.sqrt(fieldRng());
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      const w = rand(fieldRng, 48, 96);
      const d = rand(fieldRng, 38, 74);
      if (tooClose(x, y, w, d)) continue;
      placedFields.push({ x, y, w, d });
      fields.push({
        id: `f-${i}-${made}`,
        x,
        y,
        w,
        d,
        rot: rand(fieldRng, -0.1, 0.1),
        kind: chance(fieldRng, 0.72) ? 'rice' : 'dry',
      });
      made++;
    }
  }

  /* ---------- trees ---------- */
  const treeRng = mulberry32(777);

  /* cherry trees — only where a garden or a precinct would keep them */
  const blossomSpots: Array<[number, number, number]> = [
    [1040, -730, 1.5],
    [940, -700, 1.25],
    [1010, -840, 1.35],
    [1110, -700, 1.1],
    [890, -820, 1.2],
    [990, -660, 1.15],
    [1080, -880, 1.05],
    [-100, -1180, 1.1],
    [250, -760, 1.2],
    [520, -980, 1.0],
    [1620, -400, 1.25],
    [1480, 140, 1.15],
    [-760, 1180, 1.1],
    [430, 1310, 1.2],
    [-480, -1200, 1.0],
    [980, -1160, 1.1],
  ];
  blossomSpots.forEach(([bx, by, bs], i) => {
    trees.push({ id: `blossom-${i}`, x: bx, y: by, kind: 'blossom', scale: bs, rot: i * 0.7 });
  });

  const treeBands: Array<[number, number, number, number, number]> = [
    [-900, -1750, 900, 300, 70],
    [900, -1800, 700, 260, 55],
    [-1900, -1200, 600, 700, 45],
    [1450, -1500, 600, 420, 45],
    [1900, 900, 500, 500, 35],
    [-1800, 700, 700, 600, 40],
    [1750, -200, 420, 420, 30],
    [0, 1450, 1500, 200, 22],
  ];
  for (const [cx, cy, w, h, count] of treeBands) {
    for (let i = 0; i < count; i++) {
      const x = cx + rand(treeRng, -w / 2, w / 2);
      const y = cy + rand(treeRng, -h / 2, h / 2);
      const kind = chance(treeRng, 0.62) ? 'pine' : chance(treeRng, 0.5) ? 'bamboo' : 'broadleaf';
      trees.push({
        id: `t-${cx}-${i}`,
        x,
        y,
        kind,
        scale: rand(treeRng, 1.0, 2.1),
        rot: rand(treeRng, 0, 6.28),
        count: kind === 'bamboo' ? randInt(treeRng, 5, 10) : undefined,
      });
    }
  }
  /* the fringe of the town: a hedgerow of scrub, orchard trees and
     bamboo clumps that follows the boundary, so that the edge of the
     built-up ground dissolves into the country instead of stopping
     at a drawn line */
  for (let i = 0; i < TOWN_RING.length; i += 1) {
    const p = TOWN_RING[i];
    const n = TOWN_RING[(i + 1) % TOWN_RING.length];
    const dx = n.x - p.x;
    const dy = n.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const clumps = 2;
    for (let c = 0; c < clumps; c++) {
      const t = (c + rand(treeRng, 0.15, 0.85)) / clumps;
      const along = rand(treeRng, -26, 26);
      const out = rand(treeRng, -46, 34);
      const x = p.x + dx * t + nx * out + (dx / len) * along;
      const y = p.y + dy * t + ny * out + (dy / len) * along;
      const kind = chance(treeRng, 0.4)
        ? 'bamboo'
        : chance(treeRng, 0.45)
          ? 'pine'
          : chance(treeRng, 0.6)
            ? 'broadleaf'
            : 'maple';
      trees.push({
        id: `fringe-${i}-${c}`,
        x,
        y,
        kind,
        scale: rand(treeRng, 0.55, 1.05),
        rot: rand(treeRng, 0, 6.28),
        count: kind === 'bamboo' ? randInt(treeRng, 4, 8) : undefined,
      });
    }
  }

  // reeds along the river and coast
  for (let i = 0; i < 90; i++) {
    const t = i / 90;
    const idx = t * (COAST.length - 1);
    const i0 = Math.floor(idx);
    const f = idx - i0;
    const c0 = COAST[i0];
    const c1 = COAST[Math.min(COAST.length - 1, i0 + 1)];
    trees.push({
      id: `reed-${i}`,
      x: c0.x + (c1.x - c0.x) * f + rand(treeRng, -30, 10),
      y: c0.y + (c1.y - c0.y) * f + rand(treeRng, -20, 20),
      kind: 'reed',
      scale: rand(treeRng, 0.7, 1.2),
      rot: rand(treeRng, 0, 6.28),
    });
  }

  /* ---------- waters ---------- */
  const waters: WaterSpec[] = [
    { id: 'bay', poly: BAY_POLY, kind: 'bay' },
    { id: 'n-river', poly: ribbon(NIHONBASHI_RIVER, 122), kind: 'river' },
    { id: 'dosan', poly: ribbon(DOSANBORI, 74), kind: 'canal' },
    { id: 'sumida', poly: ribbon(SUMIDA, 112), kind: 'river' },
    { id: 'moat', poly: MOAT_POLY, kind: 'moat' },
  ];

  return { buildings, trees, fields, walls, waters, roads: ROADS };
}

const WORLD = buildWorld();

export const BUILDINGS = WORLD.buildings;
export const TREES = WORLD.trees;
export const FIELDS = WORLD.fields;
export const WALLS = WORLD.walls;
export const WATERS = WORLD.waters;
export const CITY_ROADS = WORLD.roads;

/* ======================= POPULATION & TRAFFIC ====================== */

export const WALK_PATHS: Pt[][] = [
  ROADS[0].pts,
  ROADS[1].pts,
  ROADS[2].pts,
  ROADS[3].pts,
  ROADS[4].pts,
  ROADS[5].pts,
  ROADS[6].pts,
  ROADS[7].pts,
  ROADS[8].pts,
  ROADS[9].pts,
  ROADS[10].pts,
  ROADS[11].pts,
  // the bridge itself
  [
    { x: 250, y: 700 },
    { x: 250, y: 650 },
    { x: 250, y: 596 },
    { x: 250, y: 548 },
    { x: 250, y: 500 },
    { x: 250, y: 446 },
    { x: 250, y: 400 },
    { x: 252, y: 330 },
  ],
  // castle approach
  [
    { x: 8, y: -158 },
    { x: 40, y: -40 },
    { x: 122, y: 62 },
    { x: 202, y: 172 },
    { x: 262, y: 300 },
  ],
  // senseki approach
  [
    { x: 930, y: -640 },
    { x: 930, y: -700 },
    { x: 985, y: -760 },
  ],
];

export const BOAT_PATHS: Pt[][] = [
  NIHONBASHI_RIVER,
  DOSANBORI,
  SUMIDA,
  [
    { x: 1200, y: 560 },
    { x: 1400, y: 400 },
    { x: 1600, y: 220 },
    { x: 1850, y: 40 },
    { x: 2100, y: -100 },
  ],
];

export const CART_PATHS: Pt[][] = [ROADS[0].pts, ROADS[1].pts, ROADS[3].pts, ROADS[8].pts];

export function makePopulation(): { citizens: Citizen[]; boats: Boat[]; carts: Cart[] } {
  const rng = mulberry32(1603);
  const citizens: Citizen[] = [];
  const kinds: Citizen['kind'][] = [
    'samurai',
    'samurai',
    'retainer',
    'merchant',
    'merchant',
    'craftsman',
    'porter',
    'monk',
    'traveler',
    'messenger',
    'farmer',
    'child',
    'worker',
  ];
  for (let i = 0; i < 240; i++) {
    const kind = pick(rng, kinds);
    const path = randInt(rng, 0, WALK_PATHS.length - 1);
    citizens.push({
      id: `c-${i}`,
      kind,
      path,
      t: rng(),
      speed:
        kind === 'samurai' || kind === 'retainer' ? rand(rng, 0.004, 0.007) : rand(rng, 0.006, 0.012),
      dir: chance(rng, 0.5) ? 1 : -1,
      offset: rand(rng, -7, 7),
      cargo:
        kind === 'porter'
          ? 'pole'
          : kind === 'merchant'
            ? 'basket'
            : kind === 'worker'
              ? 'crate'
              : 'none',
      hue: rand(rng, 0, 1),
      scale: rand(rng, 0.9, 1.1),
    });
  }
  // castle workers
  for (let i = 0; i < 40; i++) {
    citizens.push({
      id: `cw-${i}`,
      kind: 'worker',
      path: randInt(rng, 12, 13),
      t: rng(),
      speed: rand(rng, 0.005, 0.011),
      dir: chance(rng, 0.5) ? 1 : -1,
      offset: rand(rng, -30, 30),
      cargo: pick(rng, ['pole', 'crate', 'sack'] as const),
      hue: rand(rng, 0, 1),
      scale: rand(rng, 0.92, 1.08),
    });
  }
  // port workers at the bridge
  for (let i = 0; i < 26; i++) {
    citizens.push({
      id: `pw-${i}`,
      kind: 'porter',
      path: 12,
      t: rng(),
      speed: rand(rng, 0.005, 0.011),
      dir: chance(rng, 0.5) ? 1 : -1,
      offset: rand(rng, -9, 9),
      cargo: pick(rng, ['basket', 'sack', 'crate'] as const),
      hue: rand(rng, 0, 1),
      scale: rand(rng, 0.9, 1.05),
    });
  }

  const boats: Boat[] = [];
  const cargos: Boat['cargo'][] = ['rice', 'timber', 'pottery', 'goods', 'passenger', 'fishing'];
  for (let i = 0; i < 22; i++) {
    boats.push({
      id: `b-${i}`,
      path: i % 5 === 3 ? 2 : i % 5 === 4 ? 3 : i % 3 === 1 ? 1 : 0,
      t: rng(),
      speed: rand(rng, 0.0016, 0.0034),
      dir: chance(rng, 0.5) ? 1 : -1,
      cargo: pick(rng, cargos),
      scale: rand(rng, 0.85, 1.25),
      offset: rand(rng, -18, 18),
    });
  }

  const carts: Cart[] = [];
  for (let i = 0; i < 9; i++) {
    carts.push({
      id: `k-${i}`,
      path: i % CART_PATHS.length,
      t: rng(),
      speed: rand(rng, 0.0022, 0.0038),
      dir: chance(rng, 0.5) ? 1 : -1,
      kind: i % 3 === 0 ? 'oxcart' : 'handcart',
      cargo: pick(rng, ['timber', 'sacks', 'produce', 'stone'] as const),
      scale: rand(rng, 0.9, 1.15),
    });
  }
  return { citizens, boats, carts };
}

/* helper for collision-free landmark hit testing */
export const LANDMARK_HIT_RADIUS: Record<string, number> = {
  castle: 300,
  nihonbashi: 120,
  dosanbori: 130,
  samurai: 180,
  merchant: 150,
  sensoji: 170,
  kanda: 190,
  countryside: 320,
};

export const castlePlateau = scalePoly(CASTLE_INNER, 0.995);
export const castleCentre = centroid(CASTLE_INNER);

export const COLOURS = { GROUND, ENV, ACCENT, WOOD, WALL, ROOF };
export type { Pt, Rng };
