export type Season = 'spring' | 'autumn';
export type LightMode = 'morning' | 'midday' | 'sunset';

export type RoofKind = 'kirizuma' | 'yosemune' | 'irimoya' | 'thatch' | 'yane';
export type Family = 'castle' | 'samurai' | 'merchant' | 'temple' | 'rural' | 'warehouse';

export interface BuildingSpec {
  id: string;
  x: number;
  y: number;
  /** footprint width (local x) */
  w: number;
  /** footprint depth (local y) */
  d: number;
  /** plan rotation in radians */
  rot: number;
  /** eave height above ground */
  h: number;
  roof: RoofKind;
  roofColor: string;
  wallColor: string;
  woodColor: string;
  family: Family;
  /** which axis the ridge runs along */
  ridgeAlong: 'x' | 'y';
  /** roof rise */
  rise: number;
  /** eave overhang in plan units */
  overhang: number;
  /** 0..1 — how much fine detail to draw */
  quality: number;
  /** decorative extras */
  extras?: Array<
    | 'noren'
    | 'sign'
    | 'awning'
    | 'lantern'
    | 'balcony'
    | 'scaffold'
    | 'veranda'
    | 'garden'
    | 'crates'
    | 'shopFront'
    | 'shoji'
    | 'banner'
    | 'finial'
  >;
  /** secondary roof ridge (for complex buildings) */
  wing?: { x: number; y: number; w: number; d: number; rot: number; h: number; rise: number };
  /** rotation of the whole structure */
  depth?: number;
}

export interface TreeSpec {
  id: string;
  x: number;
  y: number;
  kind: 'pine' | 'bamboo' | 'broadleaf' | 'blossom' | 'maple' | 'willow' | 'reed';
  scale: number;
  rot: number;
  /** for bamboo clusters */
  count?: number;
}

export interface FieldSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
  rot: number;
  kind: 'rice' | 'dry' | 'tea' | 'salt';
}

export interface RoadSpec {
  id: string;
  pts: { x: number; y: number }[];
  width: number;
  kind: 'main' | 'lane' | 'path';
}

export interface WaterSpec {
  id: string;
  /** closed polygon in plan space */
  poly: { x: number; y: number }[];
  kind: 'river' | 'canal' | 'moat' | 'bay' | 'pond';
}

export interface WallSpec {
  id: string;
  /** wall line in plan space */
  pts: { x: number; y: number }[];
  height: number;
  /** 0 = stone rampart, 1 = timber palisade */
  kind: 'stone' | 'timber';
}

export interface BridgeSpec {
  id: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  width: number;
  /** arch rise */
  arch: number;
  /** number of piers */
  piers: number;
  rails: boolean;
}

export interface Landmark {
  id: string;
  name: string;
  kanji: string;
  period: string;
  x: number;
  y: number;
  /** camera target scale */
  zoom: number;
  summary: string;
  notes: string[];
  district: string;
}

export interface Citizen {
  id: string;
  kind:
    | 'samurai'
    | 'retainer'
    | 'merchant'
    | 'craftsman'
    | 'farmer'
    | 'porter'
    | 'monk'
    | 'traveler'
    | 'messenger'
    | 'worker'
    | 'child';
  /** path index into the road network */
  path: number;
  t: number;
  speed: number;
  dir: 1 | -1;
  /** lateral offset from the path centre */
  offset: number;
  /** optional cargo */
  cargo?: 'basket' | 'crate' | 'sack' | 'pole' | 'none';
  hue: number;
  scale: number;
}

export interface Boat {
  id: string;
  path: number;
  t: number;
  speed: number;
  dir: 1 | -1;
  cargo: 'rice' | 'timber' | 'pottery' | 'goods' | 'passenger' | 'fishing';
  scale: number;
  offset: number;
}

export interface Cart {
  id: string;
  path: number;
  t: number;
  speed: number;
  dir: 1 | -1;
  kind: 'handcart' | 'oxcart' | 'wagon';
  cargo: 'timber' | 'sacks' | 'produce' | 'stone';
  scale: number;
}
