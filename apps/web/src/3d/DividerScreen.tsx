import { useEffect, useMemo } from 'react'
import { ExtrudeGeometry, TorusGeometry } from 'three'
import { layout } from '../scene/layout'
import Batch from './Batch'
import { archShape } from './arches'
import { config, part } from './parts'
import { useModelResources } from './resources'

export default function DividerScreen({ spec, mobile = false }: { spec: typeof layout.divider; mobile?: boolean }) {
  const { materials } = useModelResources()
  const c = config.divider
  const data = useMemo(() => {
    const bay = (spec.width - c.frame * 2) / spec.bays
    const width = bay - c.rail * 2
    const scaleY = spec.height / layout.divider.height
    const panels = Array.from({ length: spec.bays }, (_, i) => {
      const x = (i + .5) * bay - (spec.width - c.frame * 2) / 2
      const crown = (i === Math.floor(spec.bays / 2) ? c.centerCrown : c.outerCrown) * scaleY
      const outer = archShape(width, c.bottom, crown)
      const inner = archShape(width - c.rail * 2, c.bottom + c.rail, crown - c.rail)
      outer.holes.push(inner)
      return { x, crown, frame: new ExtrudeGeometry(outer, { depth: spec.depth, bevelEnabled: false }), glass: new ExtrudeGeometry(inner, { depth: c.glassThickness, bevelEnabled: false }) }
    })
    const parts = [part('box', 'cream', [0, spec.height - c.frame / 2, 0], [spec.width, c.frame, spec.depth])]
    for (let i = 0; i <= spec.bays; i++) parts.push(part('box', 'cream', [i * bay - (spec.width - c.frame * 2) / 2, spec.height / 2, 0], [c.frame, spec.height, spec.depth]))
    for (const panel of panels) {
      const radius = width / 2 - c.rail
      for (let x = -radius + c.ribPitch; x < radius; x += c.ribPitch * (mobile ? c.mobileRibStride : 1)) {
        const top = panel.crown - width / 2 + Math.sqrt(radius * radius - x * x)
        parts.push(part('cylinder', 'frost', [panel.x + x, (top + c.bottom + c.rail) / 2, c.glassThickness], [c.ribRadius * 2, top - c.bottom - c.rail, c.ribRadius * 2]))
      }
    }
    const ring = new TorusGeometry(c.ringDiameter / 2, c.rail / 2, config.detail.radialSegments / 2, config.detail.curveSegments)
    return { panels, parts, ring, scaleY }
  }, [c, spec, mobile])
  useEffect(() => () => { data.panels.forEach((p) => { p.frame.dispose(); p.glass.dispose() }); data.ring.dispose() }, [data])
  return <group>
    <Batch parts={data.parts} />
    {data.panels.map((p, index) => <group key={index} position={[p.x, 0, 0]}>
      <mesh geometry={p.frame} material={materials.cream} position={[0, 0, -spec.depth / 2]} castShadow />
      <mesh geometry={p.glass} material={mobile ? materials.mobileFrost : materials.frost} position={[0, 0, -c.glassThickness / 2]} />
      {(index === 0 || index === spec.bays - 1) && spec.outerRings > 0 && <mesh geometry={data.ring} material={materials.cream} position={[0, c.ringCenter * data.scaleY, 0]} />}
    </group>)}
  </group>
}
