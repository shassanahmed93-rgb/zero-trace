// ZERO TRACE - single source of truth for the block. Units = metres, Y up.
// Heading h: forward = (sin h, 0, cos h). h=0 faces +Z.
export const BLOCK = { x: 60, z: 40 };          // inner curb line (block edge) at x=+-60, z=+-40
export const ROAD_W = 14;                        // carriageway width
export const WALK_W = 4;                         // sidewalk width, both sides
export const CURB_H = 0.15;                      // sidewalks are at y=CURB_H, road at y=0
export const ROAD_X = 67, ROAD_Z = 47;           // road centre lines: x=+-67 (run along Z), z=+-47 (run along X)
export const OUT = { x: 74, z: 54 };             // outer curb line
export const EXT = { x: 104, z: 84 };            // road stubs end here (blocked by shipping containers)
export const BARRIER = { x: 98, z: 78 };         // container wall centre line on the stubs
export const ALLEY = { x: 5 };                   // gali through the block: |x|<5, z -40..40, at y=0 (cobble/concrete)
// Pakistan drives on the LEFT.

// face: which way the front looks. h = roof height. Rect is the building footprint limit.
export const PLOTS = [
  // inner block, south row (faces +z road)
  ['S1',-56,-38, 20, 36,'+z',17,'apartment'], ['S2',-38,-22, 20, 36,'+z',13,'shops'], ['S3',-22,-5, 20, 36,'+z',21,'apartment'],
  ['S4', 5, 22, 20, 36,'+z',9,'dhaba'],       ['S5',22, 40, 20, 36,'+z',24,'apartment'], ['S6',40, 56, 20, 36,'+z',14,'shops'],
  // inner block, north row (faces -z)
  ['N1',-56,-38,-36,-20,'-z',14,'shops'],     ['N2',-38,-22,-36,-20,'-z',20,'apartment'], ['N3',-22,-5,-36,-20,'-z',11,'oldtown'],
  ['N4', 5, 22,-36,-20,'-z',17,'apartment'],  ['N5',22, 40,-36,-20,'-z',12,'cinema'], ['N6',40, 56,-36,-20,'-z',22,'office'],
  // inner block, west and east sides
  ['W1',-56,-40,-20,  0,'-x',18,'apartment'], ['W2',-56,-40,  0, 20,'-x',11,'oldtown'],
  ['E1', 40, 56,-20,  0,'+x',12,'shops'],     ['E2', 40, 56,  0, 20,'+x',19,'apartment'],
  // hideout, entrance on the alley
  ['HIDE',5, 24, -9,  9,'-x', 7,'hideout'],
  // outer north strip
  ['UNI',-30,30,-82,-58,'+z',18,'university'], ['ON1',-56,-30,-80,-58,'+z',16,'shops'], ['ON2',30,56,-80,-58,'+z',23,'apartment'],
  // outer south strip
  ['BANK',-22,10, 58, 82,'-z',62,'bank'],     ['OS1',-56,-22,58,80,'-z',15,'shops'], ['OS2',10,34,58,80,'-z',20,'apartment'], ['OS3',34,56,58,80,'-z',12,'oldtown'],
  // outer east strip
  ['HOSP',78,102,-14,22,'-x',22,'hospital'],  ['OE1',78,100,-36,-14,'-x',18,'apartment'], ['OE2',78,100,22,36,'-x',10,'shops'],
  // outer west strip
  ['OW1',-100,-78,-36,-12,'+x',26,'apartment'], ['MASJID',-100,-78,-12,12,'+x',10,'mosque'], ['OW2',-100,-78,12,36,'+x',14,'shops'],
  // four outer corners (face both roads)
  ['CNE',78,100,-80,-58,'-x',30,'office'], ['CNW',-100,-78,-80,-58,'+x',20,'apartment'],
  ['CSE',78,100, 58, 80,'-x',16,'shops'],  ['CSW',-100,-78,58,80,'+x',34,'office'],
].map(([id,x0,x1,z0,z1,face,h,type]) => ({ id,x0,x1,z0,z1,face,h,type }));

// Mission markers. Keep a 6 m radius around these free of props and parked cars.
export const STOPS = {
  hideout:    { x: 0,   z: 0,     label: 'HIDEOUT' },
  hospital:   { x: 69.5,z: 4,     label: 'CITY HOSPITAL' },
  bank:       { x: -6,  z: 49.5,  label: 'NOVA BANK' },
  university: { x: 0,   z: -49.5, label: 'NOVA UNIVERSITY' },
};
export const SPAWN = { x: -40, z: 44, h: Math.PI/2 };

export function groundY(x, z) {            // drivable height
  const ax = Math.abs(x), az = Math.abs(z);
  if (ax < BLOCK.x && az < BLOCK.z) return ax < ALLEY.x ? 0 : CURB_H;
  if (ax > OUT.x && az > OUT.z) return CURB_H;
  if (ax > OUT.x && az < BLOCK.z) return CURB_H;
  if (az > OUT.z && ax < BLOCK.x) return CURB_H;
  return 0;
}
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
