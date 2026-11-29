# EDO 1603 — The Birth of Tokyo

An interactive, hand-painted historical illustration of Edo in 1603 — the year
Tokugawa Ieyasu made the old Hōjō stronghold the seat of a new shogunate.
Built with React, TypeScript and SVG/Canvas. No runtime dependencies beyond
React; every sound is synthesised in the browser.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
npm run preview    # serve the production bundle on :4173
npm run typecheck
```

## What it is

A free-camera diorama of the early castle town, drawn as a single continuous
painting rather than as a set of models:

- **Dimetric projection.** One shared plan space (x = east, y = south, z = up)
  drives the SVG world, the canvas animation layer, hit-testing and culling, so
  everything agrees about where a thing is.
- **Painter's algorithm.** Buildings, trees and terrain are sorted by depth
  (`x + y`) and drawn back to front; castle ramparts are split per edge so they
  occlude the bailey correctly.
- **Four levels of detail.** Detail is chosen from the camera zoom and applied
  as CSS classes, so a zoomed-out view does not pay for joinery, lattice work,
  roof tiles or garden furniture it cannot show.
- **Viewport culling.** Every world item is tested against the visible plan
  bounds a few times a second; at high zoom only a couple of hundred of the
  two thousand items are painted.

## Controls

| Action | Control |
| --- | --- |
| Zoom | Mouse wheel (anchored on the pointer) or pinch |
| Pan | Drag with one button, or one finger |
| Focus a point | Double-click |
| Zoom in / out | `+` / `-` |
| Whole city | `0`, or the *Whole city* button |
| Close the landmark panel | `Escape` |
| Fullscreen | The *Fullscreen* button |

The **Navigator** in the corner is a working atlas: click a mark to fly to that
landmark and open its panel.

The top bar carries the **season** (spring / autumn), the **light** (morning /
midday / sunset) and the **soundscape** (ambience and effects volumes, mute).

## Historical framing

The picture is deliberately set in 1603, not in some generic Japanese village:

- **No five-storey keep.** The famous tenshu would not be completed until 1607,
  and never in its final form. What stands on the plateau is the working
  headquarters — palaces, gate houses, yagura turrets, timber stores and
  constant construction.
- **Earthen ramparts.** The great dressed-stone walls of the later castle are
  still decades away; in 1603 the defences are banks of packed earth crowned
  with a timber palisade.
- **A new bridge.** Nihonbashi has only just been raised as a timber arch
  bridge over the river.
- **A town still being made.** The town quarter is new and loud with ambition:
  narrow frontages, deep storehouses, open shop floors, noren and awnings. The
  land between it and the fields is not empty — it is the connective tissue of
  Edo.
- **Old countryside.** Senso-ji is ancient; the precinct around it is not.
  Outside the town lie paddy fields, pine and bamboo, tidal flats and a
  coastline that has not yet been reclaimed.

## Layout

```
src/
  App.tsx              state, intro choreography, audio profile, shortcuts
  components/
    EdoWorld.tsx       SVG + canvas renderer, camera input, LOD, culling
    WorldInterface.tsx the parchment-and-ink interface and the navigator
    IntroSequence.tsx  the eight-part opening fly-through
  systems/
    camera.ts          pointer-centred zoom, pan, bounds, overview fit
    life.ts            citizens, porters, monks, carts, boats, birds, smoke
    audio.ts           the original soundscape, synthesised from nothing
  world/
    layout.ts          geography: the castle, rivers, roads, plots, landmarks
    architecture.tsx   walls, posts, engawa, shop fronts, noren, awnings
    roofs.tsx          the roof system — sori, hips, ridges, onigawara
    terrain.tsx        ground, paddy fields, water, roads, ramparts
    nature.tsx         painted foliage and garden furniture
    landmarks.tsx      Nihonbashi bridge, canal works, temple, castle works
    palette.ts         the colour range
    geometry.ts        projection and shared maths
```

## Notes on performance

The world tree is built once in React and then transformed by a single SVG
`<g>`; panning and zooming update one attribute per frame and never re-render
React. The canvas overlay carries everything that moves. On a laptop the
scene runs at 60 fps from the overview to the closest zoom, and the page
respects `prefers-reduced-motion` by skipping the introduction entirely.
