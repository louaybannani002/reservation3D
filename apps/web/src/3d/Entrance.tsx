import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, Group, RepeatWrapping } from 'three'
import { layout } from '../scene/layout'
import Batch from './Batch'
import { config, part } from './parts'

function masks() {
  const c = config.entrance
  const leaf = document.createElement('canvas')
  leaf.width = leaf.height = c.leafTextureSize
  const ctx = leaf.getContext('2d')!
  ctx.fillStyle = 'black'; ctx.fillRect(0, 0, leaf.width, leaf.height)
  ctx.fillStyle = 'white'
  for (let row = 0; row < c.leafRows; row++) for (let col = 0; col < c.leafColumns; col++) {
    const w = leaf.width / c.leafColumns, h = leaf.height / c.leafRows
    ctx.save()
    ctx.translate((col + .5) * w, (row + .5) * h)
    ctx.rotate((row % 2 ? 1 : -1) * Math.PI / 4)
    ctx.beginPath(); ctx.moveTo(-w / 3, 0)
    ctx.quadraticCurveTo(0, -h / 3, w / 3, 0)
    ctx.quadraticCurveTo(0, h / 3, -w / 3, 0)
    ctx.fill(); ctx.restore()
  }
  const leafMap = new CanvasTexture(leaf)
  leafMap.wrapS = leafMap.wrapT = RepeatWrapping
  const sign = document.createElement('canvas')
  sign.width = c.signTextureWidth; sign.height = c.signTextureHeight
  const text = sign.getContext('2d')!
  text.fillStyle = 'black'; text.fillRect(0, 0, sign.width, sign.height)
  text.fillStyle = 'white'; text.font = `bold ${sign.height * .8}px serif`; text.textAlign = 'center'; text.textBaseline = 'middle'
  text.fillText(c.sign, sign.width / 2, sign.height / 2, sign.width)
  const horizontal = leafMap.clone()
  horizontal.repeat.set(c.width / c.leafStrip, 1)
  leafMap.repeat.set(1, (c.height - c.fasciaHeight) / c.leafStrip)
  return { leaf: leafMap, horizontal, sign: new CanvasTexture(sign) }
}

export default function Entrance({ spec, open = false, facade = true }: { spec: typeof layout.door; open?: boolean; facade?: boolean }) {
  const c = config.entrance
  const left = useRef<Group>(null), right = useRef<Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  const textures = useMemo(() => masks(), [])
  useEffect(() => () => { textures.leaf.dispose(); textures.horizontal.dispose(); textures.sign.dispose() }, [textures])
  useEffect(() => { invalidate() }, [open, invalidate])
  useFrame((_, dt) => {
    if (!left.current || !right.current) return
    const target = open ? -c.openAngle : 0
    const difference = target - left.current.rotation.y
    if (Math.abs(difference) > c.animationEpsilon) {
      left.current.rotation.y += difference * (1 - Math.exp(-c.animationSpeed * Math.min(dt, .1)))
      right.current.rotation.y = -left.current.rotation.y
      invalidate()
    } else if (left.current.rotation.y !== target) {
      left.current.rotation.y = target; right.current.rotation.y = -target; invalidate()
    }
  })
  const leafWidth = spec.width / 2
  const doorParts = useMemo(() => [
    part('box', 'glass', [0, spec.height / 2, 0], [leafWidth - c.frame * 2, spec.height - c.frame * 2, c.glassThickness]),
    ...[-1, 1].flatMap((sign) => [part('box', 'black', [sign * (leafWidth - c.frame) / 2, spec.height / 2, 0], [c.frame, spec.height, c.frameDepth]),
      part('box', 'black', [0, (sign + 1) * (spec.height - c.frame) / 2 + c.frame / 2, 0], [leafWidth, c.frame, c.frameDepth])]),
  ], [c, leafWidth, spec.height])
  const parts = useMemo(() => {
    const center = -c.doorOffset
    const doorLeft = -spec.width / 2, doorRight = spec.width / 2
    const leftEdge = center - c.width / 2, rightEdge = center + c.width / 2
    const result = [part('box', 'stone', [(leftEdge + doorLeft) / 2, spec.height / 2, -c.stoneThickness / 2], [doorLeft - leftEdge, spec.height, c.stoneThickness]),
      part('box', 'stone', [(doorRight + rightEdge) / 2, spec.height / 2, -c.stoneThickness / 2], [rightEdge - doorRight, spec.height, c.stoneThickness]),
      part('box', 'stone', [center, (c.height + spec.height) / 2, 0], [c.width, c.height - spec.height, c.stoneThickness]),
      part('box', 'bronze', [center, c.height - c.fasciaHeight, c.canopyDepth / 2], [c.width, c.stoneThickness, c.canopyDepth]),
      part('box', 'bronze', [rightEdge - c.leafStrip / 2, (c.height - c.fasciaHeight) / 2, c.canopyDepth], [c.leafStrip, c.height - c.fasciaHeight, c.stoneThickness]),
      part('box', 'bronze', [center, c.height - c.fasciaHeight - c.leafStrip / 2, c.canopyDepth], [c.width, c.leafStrip, c.stoneThickness]),
      part('box', 'bronze', [center, c.height - c.fasciaHeight / 2, c.canopyDepth], [c.width, c.fasciaHeight, c.stoneThickness])]
    result.push(part('box', 'stone', [0, -c.rise * c.steps / 2, c.landingDepth / 2], [c.stepWidth, c.rise * c.steps, c.landingDepth]))
    for (let i = 0; i < c.steps; i++) {
      const height = (c.steps - i - 1) * c.rise
      const y = -c.steps * c.rise + height
      const z = c.landingDepth + (i + .5) * c.tread
      const base = -c.steps * c.rise - c.nosing
      result.push(part('box', 'stone', [0, (y + base) / 2, z], [c.stepWidth, y - base, c.tread]))
      result.push(part('box', 'stone', [0, y + c.rise / 2, z - c.tread / 2], [c.stepWidth, c.rise, c.stoneThickness]))
      result.push(part('box', 'led', [0, y + c.rise - c.ledHeight, z - c.tread / 2 + c.ledInset], [c.stepWidth - c.ledInset * 2, c.ledHeight, c.ledHeight]))
    }
    return result
  }, [c, spec.width, spec.height])
  return <group>
    <group ref={left} position={[-spec.width / 2, 0, 0]}><group position={[leafWidth / 2, 0, 0]}><Batch parts={doorParts} /></group></group>
    <group ref={right} position={[spec.width / 2, 0, 0]}><group position={[-leafWidth / 2, 0, 0]}><Batch parts={doorParts} /></group></group>
    {facade && <>
      <Batch parts={parts} />
      <mesh position={[-c.doorOffset, c.height - c.fasciaHeight / 2, c.canopyDepth + c.signOffset]}>
        <planeGeometry args={[c.signWidth, c.signHeight]} /><meshStandardMaterial {...config.materials.gold} alphaMap={textures.sign} alphaTest={.5} />
      </mesh>
      <mesh position={[-c.doorOffset + (c.width - c.leafStrip) / 2, (c.height - c.fasciaHeight) / 2, c.canopyDepth + c.signOffset]}>
        <planeGeometry args={[c.leafStrip, c.height - c.fasciaHeight]} /><meshStandardMaterial {...config.materials.led} alphaMap={textures.leaf} alphaTest={.5} />
      </mesh>
      <mesh position={[-c.doorOffset, c.height - c.fasciaHeight - c.leafStrip / 2, c.canopyDepth + c.signOffset]}>
        <planeGeometry args={[c.width, c.leafStrip]} /><meshStandardMaterial {...config.materials.led} alphaMap={textures.horizontal} alphaTest={.5} />
      </mesh>
    </>}
  </group>
}
