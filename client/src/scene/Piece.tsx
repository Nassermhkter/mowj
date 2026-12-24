import type { CatalogPiece } from "@/lib/catalog";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { brand } from "@shared/brand.config";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { bentPlane } from "./geometry";
import { easeInOutCubic, type Layout, type Slot } from "./layout";
import type { RoomMaterials } from "./materials";
import { runtime, wrapRail } from "./runtime";
import { showroom } from "./store";
import { statusTagTexture, TAG_ASPECT } from "./tags";
import { alphaAt, contactShadowTexture, type PieceTexture } from "./textures";

const c = brand.theme.colors;
const tmpV = new THREE.Vector3();
const tmpHits: THREE.Intersection[] = [];

type Props = {
  piece: CatalogPiece;
  slot: Slot;
  tex: PieceTexture;
  layout: Layout;
  m: RoomMaterials;
  focused: boolean;
  anyFocused: boolean;
};

/** Pendulum constants: natural frequency (rad/s) and damping ratio. */
const SWING = {
  rail: { w0: 2 * Math.PI * 1.05, zeta: 0.11 },
  peg: { w0: 2 * Math.PI * 1.35, zeta: 0.13 },
  stand: { w0: 2 * Math.PI * 2.4, zeta: 0.3 },
};

export function Piece({ piece, slot, tex, layout, m, focused, anyFocused }: Props) {
  const root = useRef<THREE.Group>(null);
  const swing = useRef<THREE.Group>(null);
  const blob = useRef<THREE.Mesh>(null);
  const invalidate = useThree(s => s.invalidate);
  const camera = useThree(s => s.camera);
  const size = useThree(s => s.size);

  const photo = piece.imageKind === "photo";
  const hangs = slot.kind !== "stand";
  const h = photo ? slot.height * 0.72 : slot.height;
  const w = h * tex.aspect;
  const bend = photo ? 0 : hangs ? 0.075 : 0.05;
  const geom = useMemo(() => bentPlane(tex.aspect, photo ? "flat" : hangs ? "hang" : "stand", bend), [tex.aspect, photo, hangs, bend]);

  /** where the picture's centre sits relative to the pivot */
  const offsetY = useMemo(() => {
    if (photo) {
      if (slot.kind === "stand") return h / 2 + 0.03;
      return -(h / 2 + 0.075);
    }
    if (slot.kind === "rail") return 0.01 - h / 2;
    if (slot.kind === "stand") return h / 2 - 0.004;
    return slot.hangAt * h - h / 2;
  }, [photo, slot.kind, slot.hangAt, h]);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: tex.tex,
      roughness: 0.9,
      metalness: 0,
      // soft cut-out edges: blended, but still writing depth so overlapping pieces sort cleanly
      transparent: !photo,
      alphaTest: photo ? 0 : 0.06,
      depthWrite: true,
    });
    return mat;
  }, [tex.tex, photo]);
  const depthMat = useMemo(
    () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex.tex, alphaTest: photo ? 0 : 0.5 }),
    [tex.tex, photo],
  );
  useEffect(() => () => {
    material.dispose();
    depthMat.dispose();
  }, [material, depthMat]);

  const tagTex = useMemo(() => {
    if (piece.status === "available") return null;
    const kraft = (m.tex.kraft?.image as HTMLImageElement | undefined) ?? null;
    return piece.status === "sold" ? statusTagTexture("Sold", c.rust, kraft) : statusTagTexture("On hold", c.ink, kraft);
  }, [piece.status, m.tex.kraft]);
  const tagMat = useMemo(
    () => (tagTex ? new THREE.MeshStandardMaterial({ map: tagTex, alphaTest: 0.5, roughness: 0.95 }) : null),
    [tagTex],
  );
  const tagDepth = useMemo(
    () => (tagTex ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tagTex, alphaTest: 0.5 }) : null),
    [tagTex],
  );

  // pick only where the cloth is (low-res alpha mask)
  const raycast = useMemo(
    () =>
      function (this: THREE.Mesh, raycaster: THREE.Raycaster, hits: THREE.Intersection[]) {
        tmpHits.length = 0;
        THREE.Mesh.prototype.raycast.call(this, raycaster, tmpHits);
        for (const hit of tmpHits) {
          if (!hit.uv || alphaAt(tex, hit.uv.x, hit.uv.y) > 110) hits.push(hit);
        }
      },
    [tex],
  );

  const sim = useRef({ th: 0, om: 0, f: focused ? 1 : 0, back: 0, lastRect: "" });
  const kind = slot.kind === "rail" ? SWING.rail : slot.kind === "stand" ? SWING.stand : SWING.peg;

  useEffect(() => {
    invalidate();
  }, [focused, anyFocused, invalidate]);

  useFrame((state, rawDt) => {
    const g = root.current;
    const s = swing.current;
    if (!g || !s) return;
    // timelines use real time (so slow devices still finish them); physics runs in small steps
    const dt = Math.min(rawDt, 0.12);
    const st = sim.current;
    const bay = layout.bays.find(b => b.wall.id === slot.wall)!;
    let busy = false;

    // ── rest pose ───────────────────────────────────────────
    let rx = slot.x;
    if (bay.rail) {
      const local = slot.x - bay.rail.bayX + runtime.rail.u;
      rx = bay.rail.bayX + (bay.rail.loop ? wrapRail(local, bay.rail.length) : local);
    }
    const backTarget = anyFocused && !focused ? 1 : 0;
    st.back += (backTarget - st.back) * (1 - Math.exp(-dt * 7));
    if (Math.abs(backTarget - st.back) > 0.002) busy = true;
    const restZ = slot.z - 0.06 * st.back;

    // ── focus pose ──────────────────────────────────────────
    const fTarget = focused ? 1 : 0;
    if (st.f !== fTarget) {
      const step = dt / 0.62;
      st.f = fTarget > st.f ? Math.min(1, st.f + step) : Math.max(0, st.f - step);
      busy = true;
    }
    const e = easeInOutCubic(st.f);

    if (e > 0) {
      const L = runtime.layout ?? layout;
      const t = Math.tan((L.frame.fov * Math.PI) / 360);
      const camZ = 0.3 + L.distance;
      const restDist = camZ - restZ;
      const frac = h / (2 * restDist * t);
      const phone = L.device === "phone";
      const want = phone ? 0.34 : 0.52;
      const mag = Math.min(3.2, Math.max(phone ? 1.2 : 1.5, want / frac));
      const d = restDist / mag;
      const nx = phone ? 0 : -0.27;
      const ny = phone ? 0.5 : 0.02;
      const camX = bay.x;
      const tx = camX + nx * d * t * L.aspect;
      const ty = L.frame.cy + ny * d * t - offsetY;
      const tz = camZ - d;
      g.position.set(rx + (tx - rx) * e, slot.y + (ty - slot.y) * e, restZ + (tz - restZ) * e);
      g.rotation.set(slot.tilt * (1 - e), slot.rotY * (1 - e), 0);
    } else {
      g.position.set(rx, slot.y, restZ);
      g.rotation.set(slot.tilt, slot.rotY, 0);
    }

    // ── sway (damped pendulum) ──────────────────────────────
    const sway = brand.effect.sway;
    const imp = runtime.impulses.get(piece.id);
    if (imp) {
      st.om += imp * (slot.kind === "stand" ? 0.22 : 0.42) * sway;
      runtime.impulses.delete(piece.id);
    }
    let drive = 0;
    if (bay.rail && e < 1) drive = -Math.max(-6, Math.min(6, runtime.rail.accel)) / 0.55;
    const steps = Math.max(1, Math.ceil(dt * 120));
    const hdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      const acc = -kind.w0 * kind.w0 * st.th - 2 * kind.zeta * kind.w0 * st.om + drive * 0.6 * sway;
      st.om += acc * hdt;
      st.th += st.om * hdt;
    }
    const lim = 0.16 * Math.max(0.05, sway);
    if (st.th > lim) (st.th = lim), (st.om = Math.min(0, st.om));
    if (st.th < -lim) (st.th = -lim), (st.om = Math.max(0, st.om));
    const damp = 1 - e * 0.85;
    s.rotation.z = st.th * damp;
    if (Math.abs(st.th) > 1e-4 || Math.abs(st.om) > 1e-4) busy = true;
    else (st.th = 0), (st.om = 0);

    if (blob.current) {
      const mat = blob.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.5 * (1 - Math.min(1, e * 3));
    }

    // ── arrows beside the opened piece ──────────────────────
    if (focused && e > 0.98) {
      tmpV.set(0, offsetY, 0);
      s.localToWorld(tmpV);
      const cx = tmpV.x;
      const cy = tmpV.y;
      const cz = tmpV.z;
      const pts = [
        [cx - w / 2, cy - h / 2],
        [cx + w / 2, cy + h / 2],
      ].map(([x, y]) => tmpV.set(x, y, cz).project(camera).clone());
      const left = ((pts[0].x + 1) / 2) * size.width;
      const right = ((pts[1].x + 1) / 2) * size.width;
      const top = ((1 - pts[1].y) / 2) * size.height;
      const bottom = ((1 - pts[0].y) / 2) * size.height;
      const key = `${Math.round(left)}|${Math.round(right)}|${Math.round(top)}|${Math.round(bottom)}`;
      if (key !== st.lastRect) {
        st.lastRect = key;
        showroom.set({ focusRect: { left, right, top, bottom } });
      }
    } else if (!focused) {
      st.lastRect = "";
    }

    if (busy) {
      runtime.shadowDirty = true;
      runtime.busyUntil = Math.max(runtime.busyUntil, state.clock.elapsedTime + 0.05);
      invalidate();
    }
  });

  const over = (ev: ThreeEvent<PointerEvent>) => {
    ev.stopPropagation();
    if (ev.pointerType === "touch" || runtime.rail.dragging) return;
    const st = showroom.get();
    if (st.focusedId !== null) return;
    if (st.hover?.id !== piece.id) {
      runtime.impulses.set(piece.id, ev.nativeEvent.movementX >= 0 ? 1 : -1);
      invalidate();
    }
    showroom.set({ hover: { id: piece.id, x: ev.nativeEvent.clientX, y: ev.nativeEvent.clientY } });
    document.body.style.cursor = "pointer";
  };
  const move = (ev: ThreeEvent<PointerEvent>) => {
    if (ev.pointerType === "touch" || runtime.rail.dragging) return;
    if (showroom.get().focusedId !== null) return;
    ev.stopPropagation();
    showroom.set({ hover: { id: piece.id, x: ev.nativeEvent.clientX, y: ev.nativeEvent.clientY } });
  };
  const out = (ev: ThreeEvent<PointerEvent>) => {
    ev.stopPropagation();
    if (showroom.get().hover?.id === piece.id) showroom.set({ hover: null });
    document.body.style.cursor = "";
  };
  const click = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > 8 || runtime.rail.dragging) return;
    const st = showroom.get();
    if (st.focusedId !== null) {
      if (st.focusedId !== piece.id) showroom.set({ focusedId: null, focusRect: null });
      return;
    }
    if (st.wall !== slot.wall) {
      showroom.set({ wall: slot.wall });
      return;
    }
    document.body.style.cursor = "";
    showroom.set({ focusedId: piece.id, hover: null, focusRect: null });
  };

  const tagW = Math.min(0.2, Math.max(0.13, w * 0.24));
  const tagH = tagW / TAG_ASPECT;
  const tagPos: [number, number, number] =
    slot.kind === "stand"
      ? [w * 0.28, offsetY + h * 0.22, bend * h + 0.02]
      : [w * 0.2, offsetY + h * 0.3, bend * h * 0.6 + 0.012];

  return (
    <group ref={root}>
      <group ref={swing}>
        {photo && (
          <>
            {/* kraft card the photo is printed on */}
            <mesh position={[0, offsetY, -0.002]} material={m.kraft} castShadow receiveShadow raycast={raycast}
              onPointerOver={over} onPointerMove={move} onPointerOut={out} onClick={click}>
              <planeGeometry args={[w + 0.05, h + 0.1]} />
            </mesh>
            {hangs && (
              <mesh position={[0, offsetY + h / 2 + 0.05 + 0.04, 0]} material={m.string}>
                <cylinderGeometry args={[0.002, 0.002, 0.08, 6]} />
              </mesh>
            )}
          </>
        )}
        <mesh
          geometry={geom}
          material={material}
          customDepthMaterial={depthMat}
          position={[0, offsetY - (photo ? 0.015 : 0), 0]}
          scale={[h, h, h]}
          castShadow
          receiveShadow={!photo}
          raycast={photo ? () => null : raycast}
          onPointerOver={photo ? undefined : over}
          onPointerMove={photo ? undefined : move}
          onPointerOut={photo ? undefined : out}
          onClick={photo ? undefined : click}
        />
        {tagMat && (
          <mesh position={tagPos} rotation={[0, 0, slot.kind === "stand" ? 0.12 : -0.32]} material={tagMat} customDepthMaterial={tagDepth ?? undefined} castShadow>
            <planeGeometry args={[tagW, tagH]} />
          </mesh>
        )}
      </group>
      {slot.kind === "stand" && (
        <mesh ref={blob} position={[0, 0.002, 0.01]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <planeGeometry args={[w * 1.1, Math.min(0.3, w * 0.55)]} />
          <meshBasicMaterial map={contactShadowTexture()} transparent opacity={0.5} depthWrite={false} color="#3a2a1c" />
        </mesh>
      )}
    </group>
  );
}
