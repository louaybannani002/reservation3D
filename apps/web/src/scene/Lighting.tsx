import { useEffect, useMemo } from 'react'
import { Environment } from '@react-three/drei'
import { CanvasTexture, EquirectangularReflectionMapping, Object3D, SRGBColorSpace } from 'three'
import { ceilingY, foundation as f, tuple } from './layout'
import type { LightingMode } from './layout'

function Downlight({ x, z, mode }: { x: number; z: number; mode: LightingMode }) {
  const target = useMemo(() => { const object = new Object3D(); object.position.set(x, 0, z); return object }, [x, z])
  return <>
    <primitive object={target} />
    <spotLight position={[x, ceilingY - f.fixtures.spots.trimDepth, z]} target={target} color={f.lighting.spots.color}
      intensity={mode === 'day' ? f.lighting.spots.dayIntensity : f.lighting.spots.eveningIntensity}
      angle={f.lighting.spots.angle} penumbra={f.lighting.spots.penumbra} distance={f.lighting.spots.distance} decay={2} />
  </>
}
export default function Lighting({ mode, fixtures = true }: { mode: LightingMode; fixtures?: boolean }) {
  const reflection = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = f.floor.textureSize
    canvas.height = canvas.width / 2
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Reflection material could not be created.')
    const gradient = context.createLinearGradient(0, 0, 0, canvas.height)
    gradient.addColorStop(0, f.lighting.ambient.sky)
    gradient.addColorStop(0.5, f.materials.ceiling.color)
    gradient.addColorStop(1, f.lighting.ambient.ground)
    context.fillStyle = gradient
    context.fillRect(0, 0, canvas.width, canvas.height)
    const map = new CanvasTexture(canvas)
    map.mapping = EquirectangularReflectionMapping
    map.colorSpace = SRGBColorSpace
    return map
  }, [])
  useEffect(() => () => reflection.dispose(), [reflection])
  const target = useMemo(() => { const object = new Object3D(); object.position.fromArray(f.lighting.daylight.target); return object }, [])
  const spots = f.fixtures.spots
  const pendants = f.fixtures.pendants
  const groups = spots.rowsX.flatMap((x) => spots.stationsZ.map((z) => ({ x, z })))
  const extent = f.lighting.daylight.shadowExtent
  return <><Environment map={reflection} environmentIntensity={mode === 'day' ? f.lighting.ambient.environmentDay : f.lighting.ambient.environmentEvening} /><group name="lighting">
    <hemisphereLight args={[f.lighting.ambient.sky, f.lighting.ambient.ground, f.lighting.ambient[mode]]} />
    <primitive object={target} />
    <directionalLight position={tuple(f.lighting.daylight.position)} target={target} color={f.lighting.daylight.color} intensity={f.lighting.daylight[mode]}
      castShadow shadow-autoUpdate={false} shadow-needsUpdate shadow-mapSize={[f.render.shadowMapSize, f.render.shadowMapSize]} shadow-camera-left={-extent / 2} shadow-camera-right={extent / 2}
      shadow-camera-top={extent / 2} shadow-camera-bottom={-extent / 2} shadow-camera-far={f.view.far} shadow-normalBias={0.025} />
    {fixtures && groups.map(({ x, z }, index) => <group key={index}>
      {[-1, 1].map((sign) => <group key={sign} position={[x + sign * spots.pairSpacing / 2, ceilingY - spots.trimDepth / 2, z]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -spots.trimDepth / 2, 0]}><ringGeometry args={[spots.radius, spots.trimRadius, 16]} /><meshStandardMaterial {...f.materials.frame} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -spots.trimDepth / 2, 0]}>
          <circleGeometry args={[spots.radius, 16]} /><meshStandardMaterial color={f.lighting.spots.color} emissive={f.lighting.spots.color} emissiveIntensity={f.lighting.spots.emission} />
        </mesh>
      </group>)}
      {spots.activeGroups.includes(index) && <Downlight x={x} z={z} mode={mode} />}
    </group>)}
    {fixtures && pendants.stationsZ.map((z, index) => {
      const length = ceilingY - pendants.centerY
      return <group key={index}>
        <mesh position={[pendants.x, pendants.centerY + length / 2, z]}><cylinderGeometry args={[pendants.wireRadius, pendants.wireRadius, length, 6]} /><meshStandardMaterial {...f.materials.frame} /></mesh>
        <mesh position={[pendants.x, pendants.centerY, z]}><sphereGeometry args={[pendants.radius, 20, 12]} />
          <meshStandardMaterial color={f.lighting.pendants.color} emissive={f.lighting.pendants.color} emissiveIntensity={f.lighting.pendants.emission} />
        </mesh>
        {pendants.activeIndices.includes(index) && <pointLight position={[pendants.x, pendants.centerY, z]} color={f.lighting.pendants.color}
          intensity={mode === 'day' ? f.lighting.pendants.dayIntensity : f.lighting.pendants.eveningIntensity} distance={f.lighting.pendants.distance} decay={2} />}
      </group>
    })}
  </group></>
}
