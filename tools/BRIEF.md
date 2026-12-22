# ZERO TRACE: brief for all area agents

A browser game in ONE html file (three.js as renderer, no game engine, no external assets or network). Ayan "Ghost" Khan, a hacker student in a black hoodie with green circuit lines, rides a motorbike around one Karachi-style city block ("Nova City") at evening, stops at a hospital, a bank and a university, and solves hack puzzles. Look: semi-realistic Karachi at dusk just after rain, warm low sun, neon and shop light starting to win. NOT toy-like, NOT grey boxes.

Target machine: Intel UHD laptop, 60 fps at 1366x768. Whole-scene budget seen from the street: under 170 draw calls, under 350k triangles.

## Files
- `src/layout.js` is the map: roads, plots with roof heights, stops, spawn. Read it first. Nobody edits it.
- `src/main.js` boots modules in order: ground, buildings, street, light, player, perf, game. Each exports `buildX(ctx)` returning `{ update(dt, t) }`. Nobody but the integrator edits main.js, index.html, game.js.
- `src/batch.js`: `Batcher` merges static geometry per material and 60 m cell. ALL static geometry goes through it. Use few materials (vertex colours and canvas atlases, not one material per object).
- `ctx`: `scene, camera, renderer, keys, params, colliders, dynamicColliders, lamps, state{mode,trace,ghost,target,paused}, on/emit, quality{level 0-2,shadows,rain}, player`. Comments in main.js explain each.
- Heading h: forward = (sin h, 0, cos h). Traffic drives on the LEFT. Road surface y=0, sidewalks y=0.15 (`groundY(x,z)`).

Edit only files you own; add more files under `src/<yourarea>/` if useful. Other agents edit theirs at the same time, so if the build fails in a file that isn't yours, wait a few seconds and retry. Need something from another area? Say so in your report, don't edit it.

## Seeing your work
`node tools/shot.mjs <yourarea>` builds to `shots/<yourarea>.html` and takes 4 screenshots; with a second argument it runs your script (`export default async ({page, shot}) => {}`; put scripts in `tools/<yourarea>-*.mjs`). `ZT.cam(pos,at)` places a debug camera, `ZT.run(seconds)` steps the sim fast, `ZT.ctx.manual=true` stops the automatic stepping. LOOK at the screenshots with the Read tool, from the street (eye 1.7 m) and from above. List what looks fake, fix it, look again; at least two such rounds. Keep each check under a minute; the GPU is shared with four other agents, so frame times you measure now are noisy.

## Rules that prevent the usual bugs
- No coplanar overlapping faces: offset decals and signs by 3 cm or more (or use polygonOffset). Camera near=0.3, far=600.
- Nothing floats or sinks: props sit on `groundY`. Nothing pokes out of its plot or into the road, except balconies and signs above 3.2 m (max 1.6 m out).
- Anything solid the bike can reach gets a collider. Outer-plot facades and inner facades are colliders too.
- No Math.random in world building: use `rng(seed)`. No per-frame allocations in update().
- No real company logos or brand names. Urdu text on signs is welcome (canvas renders it right-to-left; font stack `"Urdu Typesetting","Noto Nastaliq Urdu","Segoe UI",Arial`), spell it correctly and keep it simple.

Report back in under 200 words: what you built, API others need, the fakes you found and fixed, what is still weak.
