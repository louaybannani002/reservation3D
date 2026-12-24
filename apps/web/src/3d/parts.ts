import { layout } from '../scene/layout'
import { Euler, Quaternion } from 'three'

export const config = layout.components
export type Vec3 = [number, number, number]
export type MaterialName = keyof typeof config.materials
export type Kind = 'box' | 'soft' | 'sphere' | 'cylinder' | 'back' | 'tumbler'
export type Part = { kind: Kind; material: MaterialName; p: Vec3; s: Vec3; r: Vec3 }
export type Placement = { x: number; z: number; rotation: number }
export type TableSpec = Placement & { width: number; depth: number; height: number; capacity: number }
export const part = (kind: Kind, material: MaterialName, p: Vec3, s: Vec3, r: Vec3 = [0, 0, 0]): Part => ({ kind, material, p, s, r })

export function chairParts(c = config.chair): Part[] {
  const result = [part('soft', 'upholstery', [0, c.seatHeight - c.seatThickness / 2, 0], [c.seatWidth, c.seatThickness, c.seatDepth]),
    part('back', 'upholstery', [0, c.height - c.backHeight, 0], [c.width, c.backHeight, c.depth])]
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    result.push(part('box', 'wood', [x * (c.width / 2 - c.legInset), (c.seatHeight - c.seatThickness) / 2, z * (c.depth / 2 - c.legInset)],
      [c.legSection, c.seatHeight - c.seatThickness, c.legSection], [z * c.legSplay, 0, -x * c.legSplay]))
  }
  for (const sign of [-1, 1]) result.push(part('box', 'wood', [sign * (c.width / 2 - c.backThickness), (c.seatHeight + c.height - c.backHeight) / 2, -c.depth / 4],
    [c.supportWidth, c.height - c.backHeight - c.seatHeight + c.seatThickness, c.supportWidth]))
  for (const angle of c.tuftAngles) result.push(part('sphere', 'tuft', [Math.cos(angle) * (c.width / 2 - c.backThickness), c.height - c.backHeight / 2, -Math.sin(angle) * (c.depth / 2 - c.backThickness)],
    [c.tuftRadius * 2, c.tuftRadius * 2, c.tuftRadius]))
  return result
}

export function tableParts(t: Pick<TableSpec, 'width' | 'depth' | 'height' | 'capacity'>): Part[] {
  if (![2, 4, 6].includes(t.capacity)) throw new Error('DiningTable supports 2, 4 or 6 places.')
  const c = config.table
  const result = [part('soft', 'table', [0, t.height - c.topThickness / 2, 0], [t.width, c.topThickness, t.depth]),
    part('box', 'black', [0, (t.height - c.topThickness) / 2, 0], [c.stem, t.height - c.topThickness, c.stem]),
    part('soft', 'black', [0, c.baseHeight / 2, 0], [c.baseWidth, c.baseHeight, c.baseDepth]),
    part('box', 'black', [0, t.height + c.holderHeight / 2, 0], [c.holderWidth, c.holderHeight, c.holderDepth])]
  for (const sign of [-1, 1]) for (let i = 0; i < t.capacity / 2; i++) {
    const x = (i + .5) * t.width / (t.capacity / 2) - t.width / 2
    result.push(part('box', 'mat', [x, t.height + c.matThickness / 2, sign * (t.depth / 2 - c.edgeInset - c.matDepth / 2)], [Math.min(c.matWidth, t.width / (t.capacity / 2) - c.edgeInset * 2), c.matThickness, c.matDepth]))
    result.push(part('tumbler', 'glass', [x + c.matWidth / 3, t.height + c.matThickness, sign * (t.depth / 2 - c.matDepth)], [c.glassRadius * 2, c.glassHeight, c.glassRadius * 2]))
  }
  return result
}

export function placeParts(parts: Part[], position: Placement): Part[] {
  const cos = Math.cos(position.rotation), sin = Math.sin(position.rotation)
  const rotation = new Quaternion().setFromEuler(new Euler(0, position.rotation, 0))
  return parts.map((p) => {
    const euler = new Euler().setFromQuaternion(rotation.clone().multiply(new Quaternion().setFromEuler(new Euler(...p.r))))
    return { ...p, p: [position.x + p.p[0] * cos + p.p[2] * sin, p.p[1], position.z - p.p[0] * sin + p.p[2] * cos], r: [euler.x, euler.y, euler.z] }
  })
}
