import { useEffect, useMemo } from 'react'
import { ExtrudeGeometry, Shape } from 'three'
import { layout } from '../scene/layout'
import Batch from './Batch'
import { config, part } from './parts'
import { useModelResources } from './resources'
import { archShape } from './arches'

/** Front faces local -X; the rear assembly includes an explicitly estimated oven alcove. */
export default function Bar({ spec, rear = true, pendants = true }: { spec: typeof layout.bar; rear?: boolean; pendants?: boolean }) {
  const { materials } = useModelResources()
  const c = config.bar
  const data = useMemo(() => {
    const front = (z: number) => -spec.depth / 2 - spec.bow * Math.cos(z / spec.length * Math.PI)
    const shape = (overhang: number) => {
      const s = new Shape()
      const end = Math.min(spec.endRadius, spec.depth / 2)
      s.moveTo(spec.depth / 2 + overhang, -spec.length / 2 + end)
      s.quadraticCurveTo(spec.depth / 2 + overhang, -spec.length / 2 - overhang, 0, -spec.length / 2 - overhang)
      s.quadraticCurveTo(-spec.depth / 2 - overhang, -spec.length / 2 - overhang, front(-spec.length / 2 + end) - overhang, -spec.length / 2 + end)
      for (let i = 1; i <= c.samples; i++) {
        const z = -spec.length / 2 + end + i / c.samples * (spec.length - end * 2)
        s.lineTo(front(z) - overhang, z)
      }
      s.quadraticCurveTo(-spec.depth / 2 - overhang, spec.length / 2 + overhang, 0, spec.length / 2 + overhang)
      s.quadraticCurveTo(spec.depth / 2 + overhang, spec.length / 2 + overhang, spec.depth / 2 + overhang, spec.length / 2 - end)
      s.closePath()
      return s
    }
    const body = new ExtrudeGeometry(shape(0), { depth: spec.height - c.topThickness, bevelEnabled: false, curveSegments: config.detail.curveSegments })
    const top = new ExtrudeGeometry(shape(c.overhang), { depth: c.topThickness, bevelEnabled: false, curveSegments: config.detail.curveSegments })
    const parts = []
    const end = Math.min(spec.endRadius, spec.depth / 2)
    for (let z = -spec.length / 2 + end; z < spec.length / 2 - end; z += c.ribPitch) parts.push(part('cylinder', 'barFront', [front(z), (spec.height - c.topThickness + c.plinth) / 2, z], [c.ribRadius * 2, spec.height - c.topThickness - c.plinth, c.ribRadius * 2]))
    const shelfX = spec.depth / 2 + c.staffPassage + c.shelfDepth / 2
    if (rear) {
      parts.push(part('box', 'teal', [shelfX - c.shelfDepth / 2 + c.oven.depth / 2, c.oven.baseHeight / 2, c.oven.z], [c.oven.depth, c.oven.baseHeight, c.oven.width]))
      const spans = [[-spec.length / 2, c.oven.z - c.oven.width / 2], [c.oven.z + c.oven.width / 2, spec.length / 2]]
      for (const [start, end] of spans) {
        if (end! <= start!) continue
        const z = (start! + end!) / 2, length = end! - start!
        parts.push(part('box', 'teal', [shelfX + c.shelfDepth / 2, c.shelfHeight / 2, z], [c.shelfThickness, c.shelfHeight, length]))
        for (const y of c.shelfLevels) parts.push(part('box', 'teal', [shelfX, y, z], [c.shelfDepth, c.shelfThickness, length]))
      }
      for (let i = 0; i <= c.shelfBays; i++) {
        const z = (i / c.shelfBays - .5) * spec.length
        if (Math.abs(z - c.oven.z) > c.oven.width / 2) parts.push(part('box', 'teal', [shelfX, c.shelfHeight / 2, z], [c.shelfDepth, c.shelfHeight, c.shelfThickness]))
      }
    }
    if (pendants) for (let i = 0; i < c.pendantCount; i++) {
      const z = ((i + .5) / c.pendantCount - .5) * spec.length
      parts.push(part('sphere', 'led', [0, c.pendantHeight, z], [c.pendantRadius * 2, c.pendantRadius * 2, c.pendantRadius * 2]),
        part('cylinder', 'black', [0, (c.ceilingHeight + c.pendantHeight) / 2, z], [c.wireRadius * 2, c.ceilingHeight - c.pendantHeight, c.wireRadius * 2]))
    }
    const ovenShape = archShape(c.oven.width, 0, c.oven.height)
    ovenShape.holes.push(archShape(c.oven.mouthWidth, c.oven.hearthHeight, c.oven.hearthHeight + c.oven.mouthHeight))
    const oven = new ExtrudeGeometry(ovenShape, { depth: c.oven.depth, bevelEnabled: false })
    return { body, top, parts, oven, shelfX }
  }, [c, spec, rear, pendants])
  useEffect(() => () => { data.body.dispose(); data.top.dispose(); data.oven.dispose() }, [data])
  return <group>
    <mesh geometry={data.body} material={materials.barFront} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow />
    <mesh geometry={data.top} material={materials.counter} rotation={[-Math.PI / 2, 0, 0]} position={[0, spec.height - c.topThickness, 0]} castShadow />
    <Batch parts={data.parts} />
    {rear && <group position={[data.shelfX - c.shelfDepth / 2, c.oven.baseHeight, c.oven.z]} rotation={[0, Math.PI / 2, 0]}>
      <mesh geometry={data.oven} material={materials.counter} castShadow />
      <mesh material={materials.black} position={[0, c.oven.hearthHeight + c.oven.mouthHeight / 2, c.oven.mouthInset]}><planeGeometry args={[c.oven.mouthWidth, c.oven.mouthHeight]} /></mesh>
    </group>}
  </group>
}
