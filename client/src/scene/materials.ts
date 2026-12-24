import { brand } from "@shared/brand.config";
import { use, useMemo } from "react";
import * as THREE from "three";
import { loadTiled } from "./textures";

const c = brand.theme.colors;
const t = brand.scene.textures;

let texPromise: Promise<Record<"plaster" | "oak" | "floor" | "pegboard" | "kraft", THREE.Texture | null>> | null = null;

export function roomTextures() {
  if (!texPromise) {
    texPromise = Promise.all([
      loadTiled(t.plaster, { srgb: true }),
      loadTiled(t.oak, { srgb: true }),
      loadTiled(t.floor, { srgb: true }),
      loadTiled(t.pegboard, { srgb: true }),
      loadTiled(t.kraft, { srgb: true }),
    ]).then(([plaster, oak, floor, pegboard, kraft]) => ({ plaster, oak, floor, pegboard, kraft }));
  }
  return texPromise;
}

function withRepeat(tex: THREE.Texture | null, rx: number, ry: number) {
  if (!tex) return null;
  const x = tex.clone();
  x.wrapS = x.wrapT = THREE.RepeatWrapping;
  x.repeat.set(rx, ry);
  x.needsUpdate = true;
  return x;
}

export type RoomMaterials = ReturnType<typeof useRoomMaterials>;

export function useRoomMaterials(totalW: number) {
  const tex = use(roomTextures());
  return useMemo(() => {
    const wallW = totalW + 24;
    const wall = new THREE.MeshStandardMaterial({
      color: c.plaster,
      map: withRepeat(tex.plaster, wallW / 2.4, 5 / 2.4),
      roughness: 0.96,
      metalness: 0,
    });
    const pier = new THREE.MeshStandardMaterial({ color: c.plaster, map: tex.plaster, roughness: 0.96 });
    const floor = new THREE.MeshStandardMaterial({
      color: c.floor,
      map: withRepeat(tex.floor, wallW / 3, 16 / 3),
      roughness: 0.82,
    });
    const skirt = new THREE.MeshStandardMaterial({ color: new THREE.Color(c.plasterDeep).multiplyScalar(0.94), roughness: 0.7 });
    const oak = new THREE.MeshStandardMaterial({ color: "#ffffff", map: tex.oak, roughness: 0.68 });
    const oakDeep = new THREE.MeshStandardMaterial({ color: c.oakDeep, map: tex.oak, roughness: 0.72 });
    const cubbyBack = new THREE.MeshStandardMaterial({ color: "#eadfcf", map: tex.oak, roughness: 0.82 });
    const pegboard = new THREE.MeshStandardMaterial({ color: "#ffffff", map: tex.pegboard, roughness: 0.78 });
    const brass = new THREE.MeshStandardMaterial({ color: new THREE.Color(c.brass).lerp(new THREE.Color("#f3dc9c"), 0.28), metalness: 1, roughness: 0.26 });
    const brassSoft = new THREE.MeshStandardMaterial({ color: c.brass, metalness: 0.9, roughness: 0.45 });
    const kraft = new THREE.MeshStandardMaterial({ color: "#ffffff", map: tex.kraft, roughness: 0.95 });
    const ink = new THREE.MeshStandardMaterial({ color: c.ink, roughness: 0.88 });
    const inkSoft = new THREE.MeshStandardMaterial({ color: c.inkSoft, roughness: 0.9 });
    const string = new THREE.MeshStandardMaterial({ color: "#efe6d6", roughness: 1 });
    return { wall, pier, skirt, floor, oak, oakDeep, cubbyBack, pegboard, brass, brassSoft, kraft, ink, inkSoft, string, tex };
  }, [tex, totalW]);
}

/** A box whose UVs are in metres, so wood grain and holes keep their real size on every board. */
const boxCache = new Map<string, THREE.BoxGeometry>();
export function meterBox(w: number, h: number, d: number, texMeters = 1) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${texMeters}`;
  const hit = boxCache.get(key);
  if (hit) return hit;
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // faces: +x, -x, +y, -y, +z, -z (4 vertices each)
  const dims: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = dims[f];
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * su) / texMeters, (uv.getY(i) * sv) / texMeters);
    }
  }
  uv.needsUpdate = true;
  boxCache.set(key, g);
  return g;
}
