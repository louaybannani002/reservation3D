import { useEffect, useMemo } from 'react'
import { ExtrudeGeometry } from 'three'
import { columnShape, foundation, layout } from '../scene/layout'
import { useModelResources } from './resources'

export default function FlutedColumn({ spec, top = spec.height }: { spec: Pick<typeof layout.columns[number], 'width' | 'height' | 'depth'>; top?: number }) {
  const { materials } = useModelResources()
  const c = foundation.column
  const geometry = useMemo(() => {
    const offset = 2 * (c.ribDepth + c.bandClearance)
    const band = columnShape(spec.width + offset, spec.depth + offset, false)
    return [new ExtrudeGeometry(columnShape(spec.width, spec.depth, true), { depth: spec.height, bevelEnabled: false }),
      new ExtrudeGeometry(band, { depth: c.topBandHeight, bevelEnabled: false }),
      new ExtrudeGeometry(band, { depth: c.lowerBandHeight, bevelEnabled: false })]
  }, [c, spec.width, spec.depth, spec.height])
  useEffect(() => () => geometry.forEach((g) => g.dispose()), [geometry])
  return <group>
    <mesh geometry={geometry[0]!} material={materials.cream} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow />
    <mesh geometry={geometry[1]!} material={materials.copper} rotation={[-Math.PI / 2, 0, 0]} position={[0, top - c.topBandHeight, 0]} />
    <mesh geometry={geometry[2]!} material={materials.copper} rotation={[-Math.PI / 2, 0, 0]} position={[0, c.lowerBandCenter - c.lowerBandHeight / 2, 0]} />
  </group>
}
