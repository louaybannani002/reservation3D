import { useEffect, useRef } from 'react'
import type { ComponentRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils } from 'three'
import { foundation as f, layout, tuple } from './layout'

export default function Navigation({ resetVersion }: { resetVersion: number }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const previousReset = useRef(resetVersion)
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => invalidate(), [resetVersion, invalidate])
  useFrame(({ camera }) => {
    if (previousReset.current !== resetVersion) {
      previousReset.current = resetVersion
      camera.position.fromArray(f.view.position)
      controls.current?.target.fromArray(f.view.target)
      controls.current?.update()
    }
    const m = f.view.margin
    camera.position.x = MathUtils.clamp(camera.position.x, m, layout.room.width - m)
    camera.position.y = MathUtils.clamp(camera.position.y, f.view.minEyeHeight, layout.room.height - m)
    camera.position.z = MathUtils.clamp(camera.position.z, -layout.room.depth + m, -m)
    if (controls.current) {
      const target = controls.current.target
      target.x = MathUtils.clamp(target.x, m, layout.room.width - m)
      target.y = MathUtils.clamp(target.y, f.view.minEyeHeight, layout.room.height - m)
      target.z = MathUtils.clamp(target.z, -layout.room.depth + m, -m)
    }
  }, -0.5)
  // Stop rendering immediately after input, including on software/mobile GPUs.
  return <OrbitControls ref={controls} makeDefault target={tuple(f.view.target)} enableDamping={false}
    minDistance={f.view.minDistance} maxDistance={f.view.maxDistance} minPolarAngle={f.view.minPolarAngle} maxPolarAngle={f.view.maxPolarAngle} />
}
