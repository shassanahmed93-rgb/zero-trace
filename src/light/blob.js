// Cheap contact shadows: ctx.makeBlob(width, length) -> mesh lying flat; the owner sets position (ground height + 0.02) and rotation.y.
import * as THREE from 'three';
export function installBlob(ctx) {
  const n = 64, a = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = Math.abs((x + .5) / n * 2 - 1), v = Math.abs((y + .5) / n * 2 - 1), k = Math.max(0, 1 - Math.pow(u ** 2.6 + v ** 2.6, 1 / 2.6)); a[(y * n + x) * 4 + 3] = 255 * Math.min(1, k * k * (3 - 2 * k) * 1.25); }
  const t = new THREE.DataTexture(a, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .74, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  ctx.makeBlob = (w = 1, l = 1) => { const m = new THREE.Mesh(geo, mat); m.scale.set(w * 1.35, 1, l * 1.35); m.renderOrder = 9; m.name = 'blob'; return m; };
  ctx.blobMaterial = mat;      // for instanced use
}
