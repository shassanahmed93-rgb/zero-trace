// Where things stand. u = coordinate along the side, off = metres from the curb: + onto the sidewalk, - onto the road.
import { PLOTS } from '../layout.js';
const P = Math.PI;
// ax: axis of u, c: curb line, d: sidewalk direction, h: heading of the lane next to this curb, ry: local +z looks at the road
export const SIDES = {
  Si: { ax:'x', c: 40, d:-1, h: P/2, ry: 0 },    So: { ax:'x', c: 54, d: 1, h:-P/2, ry: P },
  Ni: { ax:'x', c:-40, d: 1, h:-P/2, ry: P },    No: { ax:'x', c:-54, d:-1, h: P/2, ry: 0 },
  Ei: { ax:'z', c: 60, d:-1, h: P,   ry: P/2 },  Eo: { ax:'z', c: 74, d: 1, h: 0,   ry:-P/2 },
  Wi: { ax:'z', c:-60, d: 1, h: 0,   ry:-P/2 },  Wo: { ax:'z', c:-74, d:-1, h: P,   ry: P/2 },
};
export const at = (s, u, off) => { const q = SIDES[s], v = q.c + q.d*off; return q.ax === 'x' ? [u, v] : [v, u]; };
// building roof height behind the sidewalk, 0 if there is a gap
export function wallAt(s, u) { const [x, z] = at(s, u, 4.6); const p = PLOTS.find(p => x > p.x0 + .8 && x < p.x1 - .8 && z > p.z0 && z < p.z1); return p ? p.h : 0; }

export const POLES = { Si:[-36.5,-7.5,22.5,41], Ni:[-35,-7.5,16,38], Ei:[-14,12], Wi:[-14,12] };
export const LAMPS = { Si:[-47,-19,31,50], Ni:[-46,-20,27,49], Ei:[-26,-1,24], Wi:[-24,1,26], So:[-46,-24,12,34], No:[-44,-19,21,45], Eo:[-26,-6.5,15,31], Wo:[-26,-13.5,14,30] };
export const NEEM = { Si:[-53,-41.5,-30,-13.5,26.5,36], Ni:[-52,-40.5,-28.5,-14,10,32.5,43.5], Ei:[-31,-20,-7.5,5.5,18], Wi:[-30,-19,-7,7,20], So:[-51,-37,-29.5,19,27,42], No:[-51,-36.5,36,52], Eo:[-31,-20,26], Wo:[-31,-20,20,25] };
export const PALM = { So:[-19,-13.5,3,7.5], No:[-27,-14,-9,9,14,28], Eo:[-12,-1,10.5,20], Wo:[-9,-4.5,4.5,9] };
export const BOUG = { Si:[-25,-10], Ni:[-24.5,-10.5,12.8,47], Ei:[-23,1.8,27.5], Wi:[-10.5,4,-27], So:[-33,38,46], No:[-23,-11.5,11.5,24.5,-40], Eo:[-16,22.5], Wo:[-23,17] };
// parked along the curb: [u, type, colour, variant]
const W = 0xdcdcd6, SIL = 0x9aa1a6, RED = 0x8a1c1c, BLU = 0x1f3f63, GRY = 0x4b5056, BEI = 0xb8a98a, GRN = 0x1d5a3c, BLK = 0x1b1d20, RG = 0x0f7040, RB = 0x174a8c, RR = 0x9a1f22;
export const PARKED = {
  Si: [[-30.5,'hatch',W],[-25.8,'bikes',2],[-21,'sedan',BEI],[-15,'hatch',RED],[13,'bikes',2],[18,'rickshaw',RB,1],[24.5,'sedan',SIL],[30,'hatch',BLU],[35.2,'van',W],[41,'cart',0]],
  So: [[6.5,'sedan',BLK],[18,'van',SIL],[23.2,'bikes',2],[29,'rickshaw',RG,0],[32.8,'rickshaw',RR,2],[-17.5,'sedan',W],[-23.5,'cart',1],[-29,'hatch',BLU],[-35.5,'van',W]],
  Ni: [[46,'sedan',GRY],[40.5,'hatch',W],[29,'bikes',2],[21,'van',W],[14.5,'hatch',RED],[-12.5,'rickshaw',RG,0],[-16.4,'rickshaw',RR,2],[-23,'cart',2],[-30,'hatch',SIL]],
  No: [[-39,'sedan',BLU],[-26,'minibus',0xa3161c],[-16.5,'bikes',2],[11.5,'rickshaw',RR,2],[17,'hatch',W],[23,'bikes',2],[31,'van',SIL],[38.5,'sedan',W]],
  Ei: [[30,'hatch',GRN],[23,'bikes',2],[15.5,'sedan',W],[8,'rickshaw',RG,0],[-4,'van',W],[-13,'hatch',RED],[-21,'cart',3]],
  Eo: [[-30,'sedan',SIL],[-14.5,'rickshaw',RB,1],[17.5,'ambulance',0xeeeeea]],
  Wi: [[-29,'sedan',W],[-15,'bikes',2],[-5,'rickshaw',RR,2],[4,'van',BEI],[13,'sedan',BLK],[22,'cart',1]],
  Wo: [[31,'hatch',W],[23,'rickshaw',RG,0],[9,'bikes',2],[1,'sedan',GRN],[-21,'hatch',SIL],[-29,'van',W]],
};
// traffic signals: end of each approach
export const SIGNALS = [['Si',56.5,0],['Ei',-36.5,1],['Ni',-56.5,2],['Wi',36.5,3],['So',-56.5,3],['Wo',-36.5,2],['No',56.5,1],['Eo',36.5,0]];
export const STALLS = [['Si',10,'chai'],['No',-32,'chai'],['Eo',28.6,'juice'],['Ni',5.0+13.8,'paan'],['Wo',12,'chai'],['So',-41,'juice']];
