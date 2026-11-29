/* ------------------------------------------------------------------
   EDO 1603 — palette
   Muted, hand-painted, historical Japanese colour range.
-------------------------------------------------------------------*/

export const WOOD = {
  cedar: '#947455',
  oak: '#514236',
  hinoki: '#C2A47D',
  weathered: '#78634E',
  pale: '#A99172',
  dark: '#3E342B',
} as const;

export const ROOF = {
  charcoal: '#44494A',
  gray: '#626563',
  blueGray: '#778180',
  brown: '#795B45',
  tileDark: '#3A3F40',
  tileMid: '#565B5B',
  thatch: '#9C8560',
  thatchDark: '#7C6949',
} as const;

export const WALL = {
  plaster: '#E7DDC9',
  ivory: '#CFC1A8',
  agedWhite: '#E9E1D2',
  earth: '#A48C70',
  timber: '#78634E',
} as const;

export const ENV = {
  pine: '#47634A',
  moss: '#75805B',
  bamboo: '#82916A',
  maple: '#A86E54',
  blossom: '#D3A0A0',
} as const;

export const WATER = {
  river: '#769B9B',
  grayGreen: '#8EA9A0',
  deep: '#476B70',
  shallow: '#93AFAA',
} as const;

export const ACCENT = {
  vermilion: '#A74738',
  gold: '#C1A267',
  indigo: '#53677D',
} as const;

export const GROUND = {
  field: '#7C7A55',
  fieldDry: '#968A5F',
  earth: '#8B7958',
  road: '#A79474',
  roadEdge: '#7E7058',
  grass: '#6E7955',
  grassDry: '#7C7C55',
  sand: '#B5A884',
  stone: '#8D897B',
  stoneDark: '#6F6C61',
} as const;

/** per-family building palettes */
export const FAMILY_SKIN: Record<
  string,
  { roof: string; wall: string; wood: string; roofAlt: string }
> = {
  castle: { roof: ROOF.charcoal, wall: WALL.plaster, wood: WOOD.cedar, roofAlt: ROOF.tileDark },
  samurai: { roof: ROOF.gray, wall: WALL.ivory, wood: WOOD.hinoki, roofAlt: ROOF.tileMid },
  merchant: { roof: ROOF.brown, wall: WALL.earth, wood: WOOD.weathered, roofAlt: '#6B503D' },
  warehouse: { roof: ROOF.blueGray, wall: WALL.earth, wood: WOOD.weathered, roofAlt: '#687372' },
  temple: { roof: ROOF.charcoal, wall: WALL.agedWhite, wood: ACCENT.vermilion, roofAlt: ROOF.tileDark },
  rural: { roof: ROOF.thatch, wall: WALL.earth, wood: WOOD.weathered, roofAlt: ROOF.thatchDark },
};

/** low level of detail: what to skip when zoomed out */
export const LOD = {
  FAR: 0,
  MID: 1,
  NEAR: 2,
  CLOSE: 3,
} as const;

export const ZOOM = {
  MIN: 0.3,
  MAX: 3.6,
  OVERVIEW: 0.37,
} as const;
