import layout from '../../../../packages/layout/restaurant-layout.json'
import { CatmullRomCurve3, Path, Shape, Vector3 } from 'three'

export { layout }
export const foundation = layout.foundation
export type LightingMode = 'day' | 'evening'
export const tuple = (values: number[]): [number, number, number] => [values[0]!, values[1]!, values[2]!]
export const ceilingY = layout.room.height - foundation.ceiling.drop

export function coveCurve(height: number, inset = 0) {
  const points = foundation.ceiling.outline.map(([x, z]) => new Vector3(x!, height, z!))
  const center = points.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(points.length)
  return new CatmullRomCurve3(points.map((point) => point.clone().add(center.clone().sub(point).setY(0).normalize().multiplyScalar(inset))), true, 'centripetal')
}

export function ceilingShapes() {
  const room = new Shape()
  room.moveTo(0, 0)
  room.lineTo(layout.room.width, 0)
  room.lineTo(layout.room.width, layout.room.depth)
  room.lineTo(0, layout.room.depth)
  room.closePath()
  const points = coveCurve(0, foundation.ceiling.coveLip).getPoints(foundation.ceiling.segments)
  const recess = new Shape()
  points.forEach((point, i) => i === 0 ? recess.moveTo(point.x, -point.z) : recess.lineTo(point.x, -point.z))
  recess.closePath()
  const hole = new Path()
  const reversed = [...points].reverse()
  reversed.forEach((point, i) => i === 0 ? hole.moveTo(point.x, -point.z) : hole.lineTo(point.x, -point.z))
  hole.closePath()
  room.holes.push(hole)
  return { room, recess }
}

export type WallPiece = { id: string; position: [number, number, number]; size: [number, number, number] }
export function wallPieces(): WallPiece[] {
  const { width, depth, height } = layout.room
  const t = foundation.walls.thickness
  const result: WallPiece[] = []
  const add = (id: string, x: number, y: number, z: number, w: number, h: number, d: number) => { if (w > 0 && h > 0 && d > 0) result.push({ id, position: [x,y,z], size: [w,h,d] }) }
  add('left', -t / 2, height / 2, -depth / 2, t, height, depth)
  add('rear', width / 2, height / 2, -depth - t / 2, width + 2 * t, height, t)
  const entry = layout.door
  const start = entry.x - entry.width / 2
  const end = entry.x + entry.width / 2
  add('front-left', start / 2, height / 2, t / 2, start, height, t)
  add('front-right', (end + width) / 2, height / 2, t / 2, width - end, height, t)
  add('entry-header', entry.x, (entry.height + height) / 2, t / 2, entry.width, height - entry.height, t)
  let cursor = 0
  for (const opening of [...foundation.windows].sort((a, b) => a.start - b.start)) {
    add(`${opening.id}-before`, width + t / 2, height / 2, -(cursor + opening.start) / 2, t, height, opening.start - cursor)
    const length = opening.end - opening.start
    const center = -(opening.start + opening.end) / 2
    add(`${opening.id}-sill`, width + t / 2, opening.sill / 2, center, t, opening.sill, length)
    add(`${opening.id}-header`, width + t / 2, (opening.sill + opening.height + height) / 2, center, t, height - opening.sill - opening.height, length)
    cursor = opening.end
  }
  add('right-rear', width + t / 2, height / 2, -(cursor + depth) / 2, t, height, depth - cursor)
  return result
}

export function columnShape(width: number, depth: number, fluted: boolean) {
  const radius = depth / 2
  const straight = (width - depth) / 2
  const contour = new Shape()
  contour.absarc(straight, 0, radius, -Math.PI / 2, Math.PI / 2, false)
  contour.absarc(-straight, 0, radius, Math.PI / 2, 3 * Math.PI / 2, false)
  contour.closePath()
  if (!fluted) return contour
  const ribs = Math.round((2 * Math.PI * radius + 4 * straight) / foundation.column.ribPitch)
  const count = ribs * foundation.column.samplesPerRib
  const points = contour.getSpacedPoints(count)
  const shape = new Shape()
  points.forEach((point, index) => {
    const before = points[(index + count - 1) % count]!
    const after = points[(index + 1) % count]!
    const tangent = after.clone().sub(before).normalize()
    const offset = foundation.column.ribDepth * (0.5 + 0.5 * Math.cos(index / count * ribs * 2 * Math.PI))
    const x = point.x + tangent.y * offset
    const y = point.y - tangent.x * offset
    if (index === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  })
  shape.closePath()
  return shape
}
