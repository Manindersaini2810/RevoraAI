export interface CardGeometry {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint16Array;
}

/**
 * Generates a subtly beveled rounded-rectangle trading card slab (ratio 2.5 : 3.5).
 * Front face lies on +Z, back face on -Z, with smooth rim normals for crisp gold edge glints.
 */
export function buildRoundedCardGeometry(
  width = 2.0,
  height = 2.8,
  radius = 0.14,
  cornerSegs = 8
): CardGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);

  const ring: Array<[number, number]> = [];
  const corners: Array<[number, number, number]> = [
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI * 0.5],
    [-hw + r, -hh + r, Math.PI],
    [hw - r, -hh + r, Math.PI * 1.5],
  ];

  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= cornerSegs; i++) {
      const a = start + (i / cornerSegs) * (Math.PI * 0.5);
      ring.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfDepth = 0.024;
  const n = ring.length;

  // Front face center (index 0)
  positions.push(0, 0, halfDepth);
  normals.push(0, 0, 1);
  uvs.push(0.5, 0.5);

  for (let i = 0; i < n; i++) {
    const [x, y] = ring[i];
    positions.push(x, y, halfDepth);
    normals.push(0, 0, 1);
    uvs.push((x + hw) / width, (y + hh) / height);
  }
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    indices.push(0, 1 + i, 1 + next);
  }

  // Back face center
  const backCenter = positions.length / 3;
  positions.push(0, 0, -halfDepth);
  normals.push(0, 0, -1);
  uvs.push(0.5, 0.5);

  const backStart = positions.length / 3;
  for (let i = 0; i < n; i++) {
    const [x, y] = ring[i];
    positions.push(x, y, -halfDepth);
    normals.push(0, 0, -1);
    uvs.push(1 - (x + hw) / width, (y + hh) / height);
  }
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    indices.push(backCenter, backStart + next, backStart + i);
  }

  // Edge rim
  const rimStart = positions.length / 3;
  for (let i = 0; i < n; i++) {
    const [x, y] = ring[i];
    const len = Math.hypot(x, y) || 1;
    const nx = x / len;
    const ny = y / len;

    positions.push(x, y, halfDepth);
    normals.push(nx, ny, 0.15);
    uvs.push(i / n, 0);

    positions.push(x, y, -halfDepth);
    normals.push(nx, ny, -0.15);
    uvs.push(i / n, 1);
  }

  for (let i = 0; i < n; i++) {
    const a = rimStart + i * 2;
    const b = a + 1;
    const next = (i + 1) % n;
    const c = rimStart + next * 2;
    const d = c + 1;
    indices.push(a, b, c, b, d, c);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}
