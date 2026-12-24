import { RAIL, SHELF_BACK_Z, type Bay, type Cubbies, type Pegboard, type Rail, type Shelf } from "./layout";
import { meterBox, type RoomMaterials } from "./materials";

function BrassRail({ rail, m, phone }: { rail: Rail; m: RoomMaterials; phone: boolean }) {
  const len = rail.x1 - rail.x0;
  const seg = phone ? 12 : 20;
  return (
    <group>
      <mesh position={[(rail.x0 + rail.x1) / 2, RAIL.y, RAIL.z]} rotation={[0, 0, Math.PI / 2]} material={m.brass} castShadow>
        <cylinderGeometry args={[RAIL.r, RAIL.r, len, seg]} />
      </mesh>
      {[rail.x0, rail.x1].map(x => (
        <mesh key={x} position={[x, RAIL.y, RAIL.z]} material={m.brass} castShadow>
          <sphereGeometry args={[RAIL.r * 1.35, seg, 10]} />
        </mesh>
      ))}
      {rail.brackets.map(x => (
        <group key={x} position={[x, RAIL.y, 0]}>
          <mesh position={[0, 0, RAIL.z / 2]} rotation={[Math.PI / 2, 0, 0]} material={m.brassSoft} castShadow>
            <cylinderGeometry args={[RAIL.r * 0.62, RAIL.r * 0.62, RAIL.z, 12]} />
          </mesh>
          <mesh position={[0, 0, 0.006]} rotation={[Math.PI / 2, 0, 0]} material={m.brassSoft} castShadow receiveShadow>
            <cylinderGeometry args={[0.034, 0.038, 0.012, 24]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function OakCubbies({ c, m }: { c: Cubbies; m: RoomMaterials }) {
  const unitW = c.cols * c.cellW + (c.cols + 1) * c.board;
  const unitH = c.rows * c.cellH + (c.rows + 1) * c.board;
  return (
    <group position={[c.x, c.y, 0]}>
      <mesh position={[0, unitH / 2, 0.008]} geometry={meterBox(unitW, unitH, 0.016)} material={m.cubbyBack} receiveShadow />
      {Array.from({ length: c.rows + 1 }, (_, r) => (
        <mesh
          key={`h${r}`}
          position={[0, c.board / 2 + r * (c.cellH + c.board), c.depth / 2]}
          geometry={meterBox(unitW, c.board, c.depth)}
          material={m.oak}
          castShadow
          receiveShadow
        />
      ))}
      {Array.from({ length: c.cols + 1 }, (_, i) => (
        <mesh
          key={`v${i}`}
          position={[-unitW / 2 + c.board / 2 + i * (c.cellW + c.board), unitH / 2, c.depth / 2]}
          geometry={meterBox(c.board, unitH, c.depth)}
          material={m.oak}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}

function OakPegboard({ p, m, phone }: { p: Pegboard; m: RoomMaterials; phone: boolean }) {
  const t = 0.015;
  const frame = 0.032;
  const pegLen = 0.11;
  const lift = 0.16;
  return (
    <group position={[p.x, p.y, 0]}>
      <mesh position={[0, p.h / 2, p.z]} geometry={meterBox(p.w, p.h, t, 0.06)} material={m.pegboard} castShadow receiveShadow />
      {/* oak frame */}
      <mesh position={[0, p.h + frame / 2, p.z + 0.004]} geometry={meterBox(p.w + frame * 2, frame, t + 0.012)} material={m.oak} castShadow receiveShadow />
      <mesh position={[0, -frame / 2, p.z + 0.004]} geometry={meterBox(p.w + frame * 2, frame, t + 0.012)} material={m.oak} castShadow receiveShadow />
      <mesh position={[-p.w / 2 - frame / 2, p.h / 2, p.z + 0.004]} geometry={meterBox(frame, p.h, t + 0.012)} material={m.oak} castShadow receiveShadow />
      <mesh position={[p.w / 2 + frame / 2, p.h / 2, p.z + 0.004]} geometry={meterBox(frame, p.h, t + 0.012)} material={m.oak} castShadow receiveShadow />
      {p.pegs.map(g => (
        <group key={`${g.x}-${g.y}`} position={[g.x - p.x, g.y - p.y, p.z + t / 2]} rotation={[-lift, 0, 0]}>
          <mesh position={[0, 0, pegLen / 2]} rotation={[Math.PI / 2, 0, 0]} material={m.brass} castShadow>
            <cylinderGeometry args={[0.0065, 0.0065, pegLen, phone ? 8 : 14]} />
          </mesh>
          <mesh position={[0, 0, pegLen]} material={m.brass} castShadow>
            <sphereGeometry args={[0.0095, phone ? 8 : 14, 8]} />
          </mesh>
          <mesh position={[0, 0, 0.004]} rotation={[Math.PI / 2, 0, 0]} material={m.brassSoft}>
            <cylinderGeometry args={[0.014, 0.014, 0.006, 16]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function SlantedShelf({ s, m, phone }: { s: Shelf; m: RoomMaterials; phone: boolean }) {
  const th = 0.024;
  const a = s.angle;
  const frontZ = SHELF_BACK_Z + s.depth * Math.cos(a);
  // centre of the board so that its top surface at the front edge sits at (s.y, frontZ)
  const cy = s.y - ((th / 2) * Math.cos(a) - (s.depth / 2) * Math.sin(a));
  const cz = frontZ - ((th / 2) * Math.sin(a) + (s.depth / 2) * Math.cos(a));
  return (
    <group>
      <group position={[s.x, cy, cz]} rotation={[a, 0, 0]}>
        <mesh geometry={meterBox(s.len, th, s.depth)} material={m.oak} castShadow receiveShadow />
        {[-1, 1].map(k => (
          <mesh
            key={k}
            position={[k * (s.len / 2 - 0.14), -0.075, -0.03]}
            geometry={meterBox(0.03, 0.13, s.depth * 0.78)}
            material={m.oakDeep}
            castShadow
            receiveShadow
          />
        ))}
      </group>
      <mesh position={[s.x, s.y + 0.014, frontZ - 0.006]} rotation={[0, 0, Math.PI / 2]} material={m.brass} castShadow>
        <cylinderGeometry args={[0.0075, 0.0075, s.len - 0.02, phone ? 10 : 16]} />
      </mesh>
    </group>
  );
}

export function Fixtures({ bay, m, phone }: { bay: Bay; m: RoomMaterials; phone: boolean }) {
  return (
    <group>
      {bay.rail && <BrassRail rail={bay.rail} m={m} phone={phone} />}
      {bay.cubbies && <OakCubbies c={bay.cubbies} m={m} />}
      {bay.pegboard && <OakPegboard p={bay.pegboard} m={m} phone={phone} />}
      {bay.shelves?.map((s, i) => <SlantedShelf key={i} s={s} m={m} phone={phone} />)}
    </group>
  );
}
