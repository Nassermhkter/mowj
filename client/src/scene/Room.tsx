import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";
import { runtime } from "./runtime";
import { brand } from "@shared/brand.config";
import type { Layout, Sign } from "./layout";
import { meterBox, type RoomMaterials } from "./materials";

const WALL_H = 5;
/** Every glyph the wall signs may use, generated once so the font atlas never grows mid-render. */
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&,.'’-–—!?: ";

function WallSign({ sign, m }: { sign: Sign; m: RoomMaterials }) {
  const ref = useRef<THREE.Mesh>(null);
  // Paint on the wall steps back with the rest of the room while a piece is open.
  useFrame(() => {
    const mat = ref.current?.material as THREE.Material | undefined;
    if (!mat) return;
    mat.transparent = true;
    mat.opacity = 1 - runtime.focus * 0.78;
  });
  return (
    <Text
      ref={ref}
      font={sign.italic ? brand.theme.fonts.wallItalic : brand.theme.fonts.wall}
      fontSize={sign.size}
      position={[sign.x, sign.y, 0.014]}
      anchorX="center"
      anchorY="middle"
      characters={GLYPHS}
      letterSpacing={sign.italic ? 0 : -0.018}
      material={sign.color === "soft" ? m.inkSoft : m.ink}
      receiveShadow
    >
      {sign.text}
    </Text>
  );
}

export function Room({ layout, m }: { layout: Layout; m: RoomMaterials }) {
  const wallW = layout.totalW + 24;
  const cx = layout.totalW / 2;
  const pierD = 0.22;
  return (
    <group>
      {/* back wall */}
      <mesh position={[cx, WALL_H / 2, 0]} material={m.wall} receiveShadow>
        <planeGeometry args={[wallW, WALL_H]} />
      </mesh>
      {/* floor */}
      <mesh position={[cx, 0, 8]} rotation={[-Math.PI / 2, 0, 0]} material={m.floor} receiveShadow>
        <planeGeometry args={[wallW, 16]} />
      </mesh>
      {/* painted skirting */}
      <mesh position={[cx, 0.05, 0.01]} geometry={meterBox(wallW, 0.1, 0.02)} material={m.skirt} receiveShadow />
      {/* plaster piers between the walls */}
      {layout.piers.map(p => (
        <group key={p.x} position={[p.x, 0, 0]}>
          <mesh position={[0, WALL_H / 2, pierD / 2]} geometry={meterBox(p.w, WALL_H, pierD, 2.4)} material={m.pier} castShadow receiveShadow />
          <mesh position={[0, 0.05, pierD + 0.01]} geometry={meterBox(p.w + 0.02, 0.1, 0.02)} material={m.skirt} receiveShadow />
        </group>
      ))}
      {layout.bays.flatMap(b => b.signs.map((s, i) => <WallSign key={`${b.wall.id}-${i}`} sign={s} m={m} />))}
    </group>
  );
}
