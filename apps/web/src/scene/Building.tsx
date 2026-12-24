import { useEffect, useMemo } from 'react'
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from 'three'
import { ceilingShapes, ceilingY, columnShape, coveCurve, foundation as f, layout, wallPieces } from './layout'
import type { LightingMode } from './layout'
import { travertineTextures } from './travertine'

function Floor() {
  const textures = useMemo(() => travertineTextures(), [])
  useEffect(() => () => textures.dispose(), [textures])
  return <mesh name="travertine-floor" position={[layout.room.width / 2, -f.floor.thickness / 2, -layout.room.depth / 2]} receiveShadow>
    <boxGeometry args={[layout.room.width, f.floor.thickness, layout.room.depth]} />
    <meshStandardMaterial {...f.materials.floor} map={textures.map} bumpMap={textures.bumpMap} bumpScale={f.floor.bumpScale} />
  </mesh>
}

function Glazing({ width, height, divisions }: { width: number; height: number; divisions: number[] }) {
  const frame = f.glazing
  return <group>
    <mesh><boxGeometry args={[width, height, frame.glassThickness]} /><meshStandardMaterial {...f.materials.glass} transparent depthWrite={false} /></mesh>
    {[-1, 1].map((sign) => <mesh key={sign} position={[0, sign * (height - frame.frameWidth) / 2, 0]} castShadow>
      <boxGeometry args={[width, frame.frameWidth, frame.frameDepth]} /><meshStandardMaterial {...f.materials.frame} />
    </mesh>)}
    {divisions.map((x, index) => <mesh key={index} position={[x - width / 2, 0, 0]} castShadow>
      <boxGeometry args={[frame.frameWidth, height, frame.frameDepth]} /><meshStandardMaterial {...f.materials.frame} />
    </mesh>)}
  </group>
}

function Ceiling({ mode }: { mode: LightingMode }) {
  const shapes = useMemo(() => ceilingShapes(), [])
  const curve = useMemo(() => coveCurve(ceilingY + f.ceiling.ledRise, f.ceiling.ledInset), [])
  const lining = useMemo(() => {
    const points = coveCurve(0, f.ceiling.coveLip).getPoints(f.ceiling.segments)
    const vertices: number[] = []
    for (let index = 0; index < points.length - 1; index++) {
      const a = points[index]!
      const b = points[index + 1]!
      vertices.push(a.x, ceilingY, a.z, b.x, ceilingY, b.z, b.x, layout.room.height, b.z,
        a.x, ceilingY, a.z, b.x, layout.room.height, b.z, a.x, layout.room.height, a.z)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    geometry.computeVertexNormals()
    return geometry
  }, [])
  useEffect(() => () => lining.dispose(), [lining])
  return <group name="recessed-ceiling">
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, ceilingY, 0]}>
      <extrudeGeometry args={[shapes.room, { depth: f.ceiling.panelThickness, bevelEnabled: false }]} />
      <meshStandardMaterial {...f.materials.ceiling} side={DoubleSide} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, layout.room.height, 0]}>
      <shapeGeometry args={[shapes.recess]} /><meshStandardMaterial {...f.materials.ceiling} side={DoubleSide} />
    </mesh>
    <mesh geometry={lining}><meshStandardMaterial {...f.materials.ceiling} side={DoubleSide} /></mesh>
    <mesh name="continuous-cove-led">
      <tubeGeometry args={[curve, f.ceiling.segments, f.ceiling.ledRadius, f.ceiling.tubeSides, true]} />
      <meshStandardMaterial color={f.lighting.cove.color} emissive={f.lighting.cove.color} emissiveIntensity={mode === 'day' ? f.lighting.cove.dayEmission : f.lighting.cove.eveningEmission} />
    </mesh>
  </group>
}

function Column({ column }: { column: typeof layout.columns[number] }) {
  const shapes = useMemo(() => {
    const offset = 2 * (f.column.ribDepth + f.column.bandClearance)
    return { fluted: columnShape(column.width, column.depth, true), plain: columnShape(column.width + offset, column.depth + offset, false) }
  }, [column.width, column.depth])
  const profile = f.column
  return <group position={[column.x, 0, column.z]} rotation={[0, column.rotation, 0]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
      <extrudeGeometry args={[shapes.fluted, { depth: column.height, bevelEnabled: false }]} />
      <meshStandardMaterial {...f.materials.column} />
    </mesh>
    {[{ y: Math.min(column.height, ceilingY) - profile.topBandHeight, height: profile.topBandHeight }, { y: profile.lowerBandCenter - profile.lowerBandHeight / 2, height: profile.lowerBandHeight }].map((band, index) => <mesh key={index} position={[0, band.y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <extrudeGeometry args={[shapes.plain, { depth: band.height, bevelEnabled: false }]} />
      <meshStandardMaterial {...f.materials.copper} />
    </mesh>)}
  </group>
}

export default function Building({ mode }: { mode: LightingMode }) {
  const walls = useMemo(() => wallPieces(), [])
  return <group name="restaurant-shell">
    <Floor />
    {walls.map((wall) => <mesh key={wall.id} name={wall.id} position={wall.position} castShadow receiveShadow>
      <boxGeometry args={wall.size} /><meshStandardMaterial {...f.materials.wall} />
    </mesh>)}
    <group position={[layout.door.x, layout.door.height / 2, layout.door.z]} rotation={[0, layout.door.rotation, 0]}>
      <Glazing width={layout.door.width} height={layout.door.height} divisions={[0, f.glazing.doorLeafWidth, layout.door.width]} />
    </group>
    {f.windows.map((window) => {
      const width = window.end - window.start
      const bays = Math.ceil(width / window.bayWidth)
      return <group key={window.id} position={[layout.room.width, window.sill + window.height / 2, -(window.start + window.end) / 2]} rotation={[0, Math.PI / 2, 0]}>
        <Glazing width={width} height={window.height} divisions={Array.from({ length: bays + 1 }, (_, i) => i * width / bays)} />
      </group>
    })}
    {layout.columns.map((column) => <Column key={column.id} column={column} />)}
    <Ceiling mode={mode} />
  </group>
}
