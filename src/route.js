// Road-following guidance: shortest way along the ring road and the alley. route(from, to) -> [[x,z],...]
const N = [[-67, 47], [0, 47], [67, 47], [67, -47], [0, -47], [-67, -47]], E = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 4]], n = N.length;
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), D = N.map((_, i) => N.map((_, j) => i === j ? 0 : Infinity)), X = N.map((_, i) => N.map((_, j) => j));
for (const [a, b] of E) D[a][b] = D[b][a] = len(N[a], N[b]);
for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (D[i][k] + D[k][j] < D[i][j] - 1e-6) { D[i][j] = D[i][k] + D[k][j]; X[i][j] = X[i][k]; }
function snap(x, z) { let best, bd = Infinity; for (const e of E) { const [a, b] = [N[e[0]], N[e[1]]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), p = [a[0] + dx * t, a[1] + dz * t], d = len(p, [x, z]); if (d < bd) { bd = d; best = { e, p }; } } return best; }
export function route(x, z, tx, tz) {
  const s = snap(x, z), t = snap(tx, tz), end = [tx, tz]; if (s.e === t.e) return [s.p, end];
  let bd = Infinity, bi, bj; for (const i of s.e) for (const j of t.e) { const d = len(s.p, N[i]) + D[i][j] + len(N[j], t.p); if (d < bd) { bd = d; bi = i; bj = j; } }
  const out = [s.p, N[bi]]; while (bi !== bj) { bi = X[bi][bj]; out.push(N[bi]); } out.push(end); return out;
}
export const routeLength = r => { let l = 0; for (let i = 1; i < r.length; i++) l += len(r[i - 1], r[i]); return l; };
export function ahead(r, d) { for (let i = 1; i < r.length; i++) { const l = len(r[i - 1], r[i]); if (d <= l && l > 0) return [r[i - 1][0] + (r[i][0] - r[i - 1][0]) * d / l, r[i - 1][1] + (r[i][1] - r[i - 1][1]) * d / l]; d -= l; } return r.at(-1); }
