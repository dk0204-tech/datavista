import * as THREE from 'three';

/**
 * Procedural palm tree — a gently leaning trunk plus feathered, drooping fronds.
 * A custom vertex attribute `aPart` marks trunk (0) and fronds (1) so the palm
 * shader can apply wind sway only to the crown.
 */
export function createPalmGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const parts: number[] = [];
  const indices: number[] = [];

  const pushTri = (a: number, b: number, c: number) => indices.push(a, b, c);

  // ---------------- Trunk ----------------
  const trunkH = 7.9;
  const radial = 9;
  const rings = 12;
  const bend = (t: number) => t * t * t * 0.7;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const y = t * trunkH;
    const radius = 0.36 * (1 - t) + 0.16 * t + 0.05 * Math.sin(t * Math.PI);
    const cx = bend(t);
    for (let s = 0; s < radial; s++) {
      const a = (s / radial) * Math.PI * 2;
      positions.push(cx + Math.cos(a) * radius, y, Math.sin(a) * radius);
      parts.push(0);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < radial; s++) {
      const a = r * radial + s;
      const b = r * radial + ((s + 1) % radial);
      const c = (r + 1) * radial + s;
      const d = (r + 1) * radial + ((s + 1) % radial);
      pushTri(a, b, c);
      pushTri(b, d, c);
    }
  }

  // ---------------- Fronds ----------------
  const crownX = bend(1);
  const crownY = trunkH - 0.12;
  const frondCount = 13;
  const segs = 9;

  for (let f = 0; f < frondCount; f++) {
    const angle = (f / frondCount) * Math.PI * 2 + Math.sin(f * 3.3) * 0.2;
    const upper = f % 3 === 0;
    const len = upper ? 3.5 + (f % 2) * 0.35 : 4.7 + (f % 4) * 0.24;
    const lift = upper ? 1.3 : 0.62 + (f % 3) * 0.16;
    const droop = upper ? 1.75 : 2.95 + (f % 2) * 0.3;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const sideX = -dirZ;
    const sideZ = dirX;

    const base = positions.length / 3;
    const rows: number[] = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const dist = t * len;
      const y = crownY + Math.sin(t * 1.85) * lift - t * t * droop;
      const cx = crownX + dirX * dist;
      const cz = dirZ * dist;
      // feathered leaflet silhouette with a V-fold along the spine
      const serration = 0.4 + 0.6 * Math.abs(Math.sin(t * Math.PI * 4.0 + f * 1.3));
      const width = 0.44 * serration * (1 - t * 0.8) + 0.012;
      const fold = width * 0.55;
      positions.push(cx + sideX * width, y - fold, cz + sideZ * width);
      positions.push(cx, y + 0.05, cz);
      positions.push(cx - sideX * width, y - fold, cz - sideZ * width);
      parts.push(1, 1, 1);
      rows.push(base + s * 3);
    }
    for (let s = 0; s < segs; s++) {
      const a = rows[s];
      const b = rows[s + 1];
      pushTri(a, a + 1, b);
      pushTri(a + 1, b + 1, b);
      pushTri(a + 1, a + 2, b + 1);
      pushTri(a + 2, b + 2, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(parts, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
