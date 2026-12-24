import * as THREE from "three";

const cache = new Map<string, THREE.BufferGeometry>();

/**
 * A plane with a gentle bulge toward the viewer, so a cut-out photo reads as cloth with volume
 * instead of a flat card. `kind` changes where the bulge sits:
 *  - "hang": bulges below the shoulders, flat at the very top (the wooden hanger stays straight)
 *  - "stand": bulges in the middle (folded knits, boots)
 *  - "flat": no bulge (paper tags)
 */
export function bentPlane(aspect: number, kind: "hang" | "stand" | "flat", bend: number) {
  const key = `${aspect.toFixed(3)}|${kind}|${bend.toFixed(3)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const w = aspect;
  const h = 1;
  const g = new THREE.PlaneGeometry(w, h, kind === "flat" ? 1 : 18, kind === "flat" ? 1 : 14);
  if (kind !== "flat") {
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const u = x / w + 0.5;
      const v = y / h + 0.5;
      const across = 1 - Math.pow(2 * u - 1, 2);
      let along: number;
      if (kind === "hang") {
        const t = THREE.MathUtils.smoothstep(v, 0.72, 0.97);
        along = (1 - t) * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, v / 0.75)));
      } else {
        along = 0.55 + 0.45 * Math.sin(Math.PI * v);
      }
      pos.setZ(i, bend * across * along);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
  }
  cache.set(key, g);
  return g;
}
