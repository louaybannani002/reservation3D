import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { InstancedMesh, Object3D } from 'three'
import type { Part } from './parts'
import { useModelResources } from './resources'

function Instances({ parts }: { parts: Part[] }) {
  const ref = useRef<InstancedMesh>(null)
  const resources = useModelResources()
  const invalidate = useThree((s) => s.invalidate)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const transform = new Object3D()
    parts.forEach((part, index) => {
      transform.position.fromArray(part.p)
      transform.scale.fromArray(part.s)
      transform.rotation.set(...part.r)
      transform.updateMatrix()
      mesh.setMatrixAt(index, transform.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    invalidate()
  }, [parts, invalidate])
  const first = parts[0]!
  return <instancedMesh ref={ref} args={[resources.geometries[first.kind], resources.materials[first.material], parts.length]} castShadow receiveShadow dispose={null} />
}

/** A draw call per geometry/material pair, not per chair or place setting. */
export default function Batch({ parts }: { parts: Part[] }) {
  const groups = useMemo(() => {
    const result = new Map<string, Part[]>()
    for (const part of parts) {
      const key = `${part.kind}:${part.material}`
      const group = result.get(key) ?? []
      group.push(part)
      result.set(key, group)
    }
    return [...result.entries()]
  }, [parts])
  return <group>{groups.map(([key, group]) => <Instances key={`${key}:${group.length}`} parts={group} />)}</group>
}
