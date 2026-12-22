// Everything that stands or moves on the street. Owner: street details agent. See street/places.js for positions.
import { Batcher } from './batch.js';
import { groundY, rng } from './layout.js';
import { materials } from './street/materials.js';
import { mat4 } from './street/kit.js';
import { SIDES, at, NEEM, PALM, BOUG, PARKED } from './street/places.js';
import { parkVehicle } from './street/vehicles.js';
import { neem, palm, shrub, leafMaterial, wind } from './street/trees.js';
import { buildProps } from './street/props.js';
import { buildFleet } from './street/fleet.js';
import { buildTraffic } from './street/traffic.js';
import { buildPeople } from './street/people.js';
export { buildVehicle, wheelGeometry, wheelKind, parkVehicle } from './street/vehicles.js';
export { materials as streetMaterials } from './street/materials.js';
export function buildStreet(ctx) {
  let plate = 0; const fleet = [];
  const M = materials(), b = new Batcher('street'), lf = new Batcher('leaves'), leafM = leafMaterial(), R = rng(99);
  const props = buildProps(ctx, b, M);
  // trees
  const kinds = { neem: [1, 2, 3, 4].map(neem), palm: [5, 6, 7].map(palm), boug: [8, 9].map(s => shrub(s, 'boug')), pot: [10, 11].map(s => shrub(s, 'pot')) };
  const plant = (kind, tbl, off, r, sc) => { let n = 0; for (const s in tbl) for (const u of tbl[s]) { const L = kinds[kind], v = L[n++ % L.length], [x, z] = at(s, u, off), q = sc + R()*.16, m = mat4(x, groundY(x, z), z, SIDES[s].ry + (kind === 'neem' ? (R()-.5)*.7 : R()*6), 0, 0, q); b.add(v.wood, M.surf, m); lf.add(v.leaf, leafM, m); props.circ(x, z, r); } };
  plant('neem', NEEM, .75, .27, .92); plant('palm', PALM, .8, .27, .95); plant('boug', BOUG, .6, .42, .95);
  plant('pot', { So: [-21.9, -21, 10.4], No: [-18.5, 18], Eo: [-9.4, 8.6], Si: [-6.6], Ni: [6.4] }, .5, .3, .95);
  // parked vehicles: 0.22 m off the curb
  for (const s in PARKED) for (const [u, type, c, variant] of PARKED[s]) {
    if (type === 'cart') { props.addCart(s, u, c); continue; }
    if (type === 'bikes') { for (let i = 0; i < c; i++) { const [x, z] = at(s, u + (i - (c-1)/2)*.95, -1.25), h = SIDES[s].ry + Math.PI + .22 + (R()-.5)*.12; parkVehicle(b, M, 'bike', { color: [0x9a1a1a, 0x16181c, 0x1c3c78, 0x9a1a1a][(R()*4)|0], plate: plate++, fleet }, x, 0, z, h, -.14, .3); props.rect(x, z, .75, 1.9, h); } continue; }
    const W = { hatch: 1.5, sedan: 1.72, van: 1.54, ambulance: 1.54, rickshaw: 1.36, minibus: 2.12 }[type], [x, z] = at(s, u, -(W/2 + .24 + R()*.08)), h = SIDES[s].h + (R()-.5)*.035;
    const v = parkVehicle(b, M, type, { color: c, variant, plate: plate++, fleet: type === 'ambulance' || type === 'minibus' ? null : fleet }, x, 0, z, h, 0, (R()-.5)*.3); props.rect(x, z, v.wid + .04, v.len, h);
  }
  b.finish(ctx.scene); lf.finish(ctx.scene);
  const parked = buildFleet(ctx, M, fleet), traffic = buildTraffic(ctx, M, props.lens), people = buildPeople(ctx);
  return { lanes: traffic.lanes, vehicles: traffic.vehicles, people: people.people, update(dt, t) { wind.value = t; parked.update(dt); traffic.update(dt, t); people.update(dt, t); } };
}
