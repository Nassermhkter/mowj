import { sceneImage, type CatalogPiece } from "@/lib/catalog";
import { gpuTier } from "@/lib/effect";
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { brand, type WallId } from "@shared/brand.config";
import { Component, Suspense, use, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Fixtures } from "./Fixtures";
import { buildLayout, deviceFor, easeInOutCubic, type Layout } from "./layout";
import { useRoomMaterials } from "./materials";
import { Piece } from "./Piece";
import { Room } from "./Room";
import { railSnap, runtime, wrapRail } from "./runtime";
import { railCommands, showroom, useShowroom } from "./store";
import { loadPieceTexture, type PieceTexture } from "./textures";

type Props = {
  byWall: Record<WallId, CatalogPiece[]>;
};

/* ───────────────────────── textures for every piece ───────────────────────── */

const setCache = new Map<string, Promise<Map<string, PieceTexture>>>();

function fontsReady() {
  const f = brand.theme.fonts.display;
  const load = Promise.all([
    document.fonts?.load(`italic 600 64px "${f}"`),
    document.fonts?.load(`600 64px "${f}"`),
  ]).catch(() => undefined);
  return Promise.race([load, new Promise(r => setTimeout(r, 1500))]);
}

function pieceTextures(list: CatalogPiece[], small: boolean) {
  const key = `${small ? "s" : "l"}|${list.map(p => `${p.id}:${p.imageUrl}`).join(",")}`;
  let p = setCache.get(key);
  if (!p) {
    p = Promise.all([
      Promise.all(list.map(piece => loadPieceTexture(sceneImage(piece.imageUrl, small), small ? 1024 : 1536).then(t => [piece.id, t] as const))),
      fontsReady(),
    ]).then(([pairs]) => {
      const m = new Map<string, PieceTexture>();
      for (const [id, t] of pairs) if (t) m.set(id, t);
      return m;
    });
    setCache.set(key, p);
  }
  return p;
}

/* ───────────────────────── lights ───────────────────────── */

function Lights({ layout, shadows, low }: { layout: Layout; shadows: boolean; low: boolean }) {
  const spot = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const phone = layout.device === "phone";
  useFrame(() => {
    const x = runtime.camX;
    spot.current?.position.set(x + (phone ? -1.9 : -3.4), phone ? 5.1 : 5.4, phone ? 4.3 : 4.7);
    target.position.set(x + (phone ? 0.25 : 0.45), 1.25, 0);
    target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={["#fffaf4", "#c9bca9", 0.52]} />
      <spotLight
        ref={spot}
        target={target}
        color="#fff5e8"
        intensity={2.9}
        decay={0}
        angle={phone ? 0.6 : 0.74}
        penumbra={0.95}
        castShadow={shadows}
        shadow-mapSize={phone || low ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-intensity={0.68}
        shadow-radius={phone || low ? 6 : 10}
        shadow-blurSamples={low ? 8 : phone ? 10 : 16}
        shadow-normalBias={0.025}
        shadow-camera-near={2}
        shadow-camera-far={18}
      />
      <primitive object={target} />
    </>
  );
}

/* ───────────────────────── camera + rail physics ───────────────────────── */

function Rig({ layout }: { layout: Layout }) {
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera;
  const invalidate = useThree(s => s.invalidate);
  const wall = useShowroom(s => s.wall);
  const focusedId = useShowroom(s => s.focusedId);
  const glide = useRef({ from: 0, to: 0, t: 1 });
  const par = useRef({ x: 0, y: 0 });
  const phone = layout.device === "phone";

  const bayX = (id: WallId) => layout.bays.find(b => b.wall.id === id)?.x ?? 0;

  // first frame / layout change: jump straight to the active wall
  useEffect(() => {
    camera.fov = layout.frame.fov;
    camera.near = 0.1;
    camera.far = 60;
    camera.updateProjectionMatrix();
    if (glide.current.t >= 1) {
      runtime.camX = bayX(showroom.get().wall);
      glide.current = { from: runtime.camX, to: runtime.camX, t: 1 };
    }
    const rail = layout.bays.find(b => b.rail)?.rail;
    if (rail) {
      const r = runtime.rail;
      r.u = railSnap(r.u, rail.spacing, rail.count, rail.loop, rail.minU, rail.maxU);
      r.v = 0;
    }
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  useEffect(() => {
    const to = bayX(wall);
    if (Math.abs(to - runtime.camX) < 1e-3) return;
    glide.current = { from: runtime.camX, to, t: 0 };
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wall]);

  useEffect(() => {
    invalidate();
    if (focusedId === null) return;
    // opening a piece on the rail rolls the rail so that piece's spot is in the middle
    const bay = layout.bays.find(b => b.rail);
    const rail = bay?.rail;
    const slot = bay?.slots.find(s => s.pieceId === focusedId);
    if (!bay || !rail || !slot) return;
    const r = runtime.rail;
    const local = slot.x - rail.bayX + r.u;
    const off = rail.loop ? wrapRail(local, rail.length) : local;
    let goal = r.u - off;
    if (!rail.loop) goal = Math.min(rail.maxU, Math.max(rail.minU, goal));
    r.goal = goal;
  }, [focusedId, invalidate, layout]);

  useEffect(() => {
    railCommands.nudge = (dir: number) => {
      const bay = layout.bays.find(b => b.rail);
      const rail = bay?.rail;
      if (!bay || !rail || showroom.get().wall !== bay.wall.id) return;
      runtime.rail.v += -dir * rail.spacing * 2.6;
      invalidate();
    };
    return () => {
      railCommands.nudge = () => {};
    };
  }, [layout, invalidate]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.12);
    let busy = false;

    // glide between walls
    const g = glide.current;
    if (g.t < 1) {
      g.t = Math.min(1, g.t + dt / brand.effect.glideSeconds);
      busy = true;
      runtime.shadowDirty = true;
    }
    const e = easeInOutCubic(g.t);
    const x = g.from + (g.to - g.from) * e;
    const dolly = Math.abs(g.to - g.from) > 0.01 ? Math.sin(Math.PI * g.t) * (phone ? 0.35 : 0.6) : 0;
    runtime.camX = x;

    // focus amount
    const fT = focusedId !== null ? 1 : 0;
    if (Math.abs(runtime.focus - fT) > 0.001) {
      runtime.focus += (fT - runtime.focus) * (1 - Math.exp(-dt * 7));
      busy = true;
    } else runtime.focus = fT;

    // pointer parallax (desktop only, tiny)
    if (!phone) {
      const k = 1 - Math.exp(-dt * 3.5);
      par.current.x += (runtime.pointer.x - par.current.x) * k;
      par.current.y += (runtime.pointer.y - par.current.y) * k;
      if (Math.abs(runtime.pointer.x - par.current.x) + Math.abs(runtime.pointer.y - par.current.y) > 0.002) busy = true;
    }
    const calm = 1 - runtime.focus;
    const px = phone ? 0 : par.current.x * 0.07 * calm;
    const py = phone ? 0 : par.current.y * 0.04 * calm;
    const camZ = 0.3 + layout.distance;
    camera.position.set(x + px, layout.frame.cy + py, camZ + dolly);
    camera.lookAt(x + px * 0.4, layout.frame.cy + py * 0.4, 0);

    // rail: drag, inertia, snap
    const rail = layout.bays.find(b => b.rail)?.rail;
    if (rail) {
      const r = runtime.rail;
      const prevV = r.v;
      if (r.dragging) {
        const nu = r.dragTarget;
        r.u = nu;
        r.goal = null;
        busy = true;
      } else {
        const target = r.goal ?? railSnap(r.u, rail.spacing, rail.count, rail.loop, rail.minU, rail.maxU);
        if (r.goal === null && Math.abs(r.v) > 0.45) {
          r.u += r.v * dt;
          r.v *= Math.exp(-2.3 * dt);
          if (!rail.loop && (r.u < rail.minU || r.u > rail.maxU)) {
            r.v += (target - r.u) * 60 * dt;
            r.v *= Math.exp(-6 * dt);
          }
          busy = true;
        } else {
          const kk = 26;
          const cc = 2 * Math.sqrt(kk) * 0.9;
          const steps = Math.max(1, Math.ceil(dt * 120));
          for (let i = 0; i < steps; i++) {
            const a = kk * (target - r.u) - cc * r.v;
            r.v += (a * dt) / steps;
            r.u += (r.v * dt) / steps;
          }
          if (Math.abs(target - r.u) < 1e-4 && Math.abs(r.v) < 1e-3) {
            r.u = target;
            r.v = 0;
            r.goal = null;
          } else busy = true;
        }
      }
      if (r.dragging || r.v !== 0 || r.goal !== null) runtime.shadowDirty = true;
      const acc = dt > 0 ? (r.v - prevV) / dt : 0;
      r.accel = r.accel * 0.5 + acc * 0.5;
      if (!busy && Math.abs(r.accel) < 1e-3) r.accel = 0;
    }

    if (busy) invalidate();
  });
  return null;
}

/* ───────────────────────── dimming veil behind an opened piece ───────────────────────── */

function Veil({ layout }: { layout: Layout }) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: brand.theme.colors.ink, transparent: true, opacity: 0, depthWrite: false }),
    [],
  );
  const z = 0.85;
  const camZ = 0.3 + layout.distance;
  const t = Math.tan((layout.frame.fov * Math.PI) / 360);
  const hh = (camZ - z) * 2 * t * 1.5;
  const ww = hh * layout.aspect * 1.2;
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    mat.opacity = runtime.focus * brand.effect.focusDim;
    m.visible = runtime.focus > 0.002;
    m.position.set(runtime.camX, layout.frame.cy, z);
  });
  return (
    <mesh
      ref={mesh}
      material={mat}
      renderOrder={2}
      raycast={function (this: THREE.Mesh, rc, hits) {
        if (runtime.focus > 0.5) THREE.Mesh.prototype.raycast.call(this, rc, hits);
      }}
      onClick={e => {
        e.stopPropagation();
        if (e.delta > 8) return;
        showroom.set({ focusedId: null, focusRect: null });
      }}
    >
      <planeGeometry args={[ww, hh]} />
    </mesh>
  );
}

/* ───────────────────────── first full frame → fade the canvas in ───────────────────────── */

function ReadySignal() {
  const frames = useRef(0);
  const invalidate = useThree(s => s.invalidate);
  useFrame(() => {
    frames.current++;
    if (frames.current < 4) invalidate();
    if (frames.current === 4) {
      showroom.set({ mode: "3d" });
      (window as unknown as { __showroomReady?: boolean }).__showroomReady = true;
    }
  });
  return null;
}

/* ───────────────────────── shadows: redraw only when something moved ───────────────────────── */

function ShadowGate({ layout }: { layout: Layout }) {
  const gl = useThree(s => s.gl);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    runtime.shadowDirty = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl, layout]);
  useFrame(() => {
    if (runtime.shadowDirty) {
      gl.shadowMap.needsUpdate = true;
      runtime.shadowDirty = false;
    }
  });
  return null;
}

/* ───────────────────────── scene ───────────────────────── */

function Scene({ layout, byWall, shadows, low }: { layout: Layout; byWall: Props["byWall"]; shadows: boolean; low: boolean }) {
  const phone = layout.device === "phone";
  const all = useMemo(() => Object.values(byWall).flat(), [byWall]);
  const textures = use(pieceTextures(all, phone));
  const m = useRoomMaterials(layout.totalW);
  const focusedId = useShowroom(s => s.focusedId);
  const byId = useMemo(() => new Map(all.map(p => [p.id, p])), [all]);

  return (
    <>
      <Lights layout={layout} shadows={shadows} low={low} />
      <Environment resolution={64} frames={1} environmentIntensity={0.55}>
        <Lightformer form="rect" intensity={2.4} color="#fff2df" position={[-4, 4.5, 4]} scale={[6, 3, 1]} target={[0, 1, 0]} />
        <Lightformer form="rect" intensity={0.7} color="#f3ebdf" position={[5, 2, 5]} scale={[5, 3, 1]} target={[0, 1, 0]} />
        <Lightformer form="rect" intensity={0.45} color="#d9c3a5" position={[0, -2.5, 3]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
      </Environment>
      <Room layout={layout} m={m} />
      {layout.bays.map(b => (
        <Fixtures key={b.wall.id} bay={b} m={m} phone={phone} />
      ))}
      {layout.bays.flatMap(b =>
        b.slots.map(slot => {
          const piece = byId.get(slot.pieceId);
          const tex = textures.get(slot.pieceId);
          if (!piece || !tex) return null;
          return (
            <Piece
              key={piece.id}
              piece={piece}
              slot={slot}
              tex={tex}
              layout={layout}
              m={m}
              focused={focusedId === piece.id}
              anyFocused={focusedId !== null}
            />
          );
        }),
      )}
      <Veil layout={layout} />
      <Rig layout={layout} />
      <ReadySignal />
      {shadows && <ShadowGate layout={layout} />}
    </>
  );
}

/* ───────────────────────── errors → still showroom ───────────────────────── */

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("[Showroom] falling back to the still showroom", err);
    showroom.set({ mode: "still" });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/* ───────────────────────── input: drag, swipe, wheel, parallax ───────────────────────── */

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const on = () => {
      clearTimeout(t);
      t = setTimeout(() => setVp({ w: window.innerWidth, h: window.innerHeight }), 120);
    };
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("resize", on);
      clearTimeout(t);
    };
  }, []);
  return vp;
}

export type Neighbour = (dir: 1 | -1) => void;

export default function Showroom3D({ byWall, onNeighbour, onWallStep }: Props & { onNeighbour: Neighbour; onWallStep: Neighbour }) {
  const vp = useViewport();
  const device = deviceFor(vp.w, vp.h);
  const aspect = vp.w / Math.max(1, vp.h);
  const layout = useMemo(() => buildLayout(byWall, device, aspect), [byWall, device, aspect]);
  runtime.layout = layout;
  const phone = device === "phone";
  const low = gpuTier() === "low";
  const shadowsMode = brand.effect.shadows;
  const shadows = shadowsMode !== "off";
  const invalidateRef = useRef<() => void>(() => {});
  const wrap = useRef<HTMLDivElement>(null);
  const visible = useShowroom(s => s.mode === "3d");

  // first visit: centre a jacket on the rail
  useEffect(() => {
    const rail = layout.bays.find(b => b.rail)?.rail;
    if (rail && runtime.rail.u === 0) runtime.rail.u = railSnap(0, rail.spacing, rail.count, rail.loop, rail.minU, rail.maxU);
  }, [layout]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    type G = { id: number; x0: number; y0: number; lastX: number; lastT: number; vel: number; u0: number; mode: "none" | "rail" | "swipe" | "v"; type: string };
    let g: G | null = null;
    const mpp = () => layout.visW / Math.max(1, el.clientWidth);
    const onRail = () => showroom.get().wall === "jackets" && showroom.get().focusedId === null && !!layout.bays.find(b => b.rail);

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lastX: e.clientX, lastT: e.timeStamp, vel: 0, u0: runtime.rail.u, mode: "none", type: e.pointerType };
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        runtime.pointer.x = (e.clientX / el.clientWidth) * 2 - 1;
        runtime.pointer.y = -((e.clientY / el.clientHeight) * 2 - 1);
        invalidateRef.current();
      }
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x0;
      const dy = e.clientY - g.y0;
      if (g.mode === "none" && Math.hypot(dx, dy) > 7) {
        if (Math.abs(dx) > Math.abs(dy) * 1.1) {
          g.mode = onRail() ? "rail" : "swipe";
          if (g.mode === "rail") {
            runtime.rail.dragging = true;
            g.u0 = runtime.rail.u;
            g.x0 = e.clientX;
            showroom.set({ hover: null });
            el.setPointerCapture?.(e.pointerId);
          }
        } else g.mode = "v";
      }
      if (g.mode === "rail") {
        const ddx = e.clientX - g.x0;
        runtime.rail.dragTarget = g.u0 + ddx * mpp();
        const dtm = Math.max(1, e.timeStamp - g.lastT);
        const inst = ((e.clientX - g.lastX) * mpp() * 1000) / dtm;
        g.vel = g.vel * 0.6 + inst * 0.4;
        runtime.rail.v = g.vel;
        g.lastX = e.clientX;
        g.lastT = e.timeStamp;
        invalidateRef.current();
      }
    };
    const up = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x0;
      if (g.mode === "rail") {
        const idle = e.timeStamp - g.lastT;
        runtime.rail.v = idle > 90 ? 0 : Math.max(-9, Math.min(9, g.vel));
        // let the click handler (which runs first) see the drag, then release
        setTimeout(() => {
          runtime.rail.dragging = false;
        }, 0);
        invalidateRef.current();
      } else if (g.mode === "swipe" && Math.abs(dx) > 48) {
        const st = showroom.get();
        if (st.focusedId !== null) onNeighbour(dx < 0 ? 1 : -1);
        else if (g.type === "touch") onWallStep(dx < 0 ? 1 : -1);
      }
      g = null;
    };
    const wheel = (e: WheelEvent) => {
      if (!onRail()) return;
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      runtime.rail.v = Math.max(-8, Math.min(8, runtime.rail.v - d * 0.012));
      invalidateRef.current();
    };
    const leave = () => {
      runtime.pointer.x = 0;
      runtime.pointer.y = 0;
      invalidateRef.current();
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerleave", leave);
    };
  }, [layout, onNeighbour, onWallStep]);

  const camZ = 0.3 + layout.distance;

  return (
    <div
      ref={wrap}
      className="absolute inset-0 touch-none select-none transition-opacity duration-700 ease-out"
      style={{ opacity: visible ? 1 : 0 }}
      aria-hidden
    >
      <Canvas
        frameloop="demand"
        dpr={low ? 1 : [1, phone ? 1.25 : 1.75]}
        shadows={shadows ? (shadowsMode === "basic" ? "percentage" : "variance") : false}
        camera={{ fov: layout.frame.fov, position: [0, layout.frame.cy, camZ], near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" }}
        onCreated={({ gl, invalidate }) => {
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 1.12;
          invalidateRef.current = invalidate;
          gl.domElement.addEventListener("webglcontextlost", ev => {
            ev.preventDefault();
            showroom.set({ mode: "still" });
          });
        }}
        onPointerMissed={() => {
          if (runtime.rail.dragging) return;
          if (showroom.get().focusedId !== null) showroom.set({ focusedId: null, focusRect: null });
        }}
      >
        <color attach="background" args={[brand.theme.colors.plaster]} />
        <SceneBoundary>
          <Suspense fallback={null}>
            <Scene layout={layout} byWall={byWall} shadows={shadows} low={low} />
          </Suspense>
        </SceneBoundary>
      </Canvas>
    </div>
  );
}
