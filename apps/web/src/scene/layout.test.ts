import { expect, test } from 'vitest'
import { ShapeGeometry } from 'three'
import { ceilingShapes, columnShape, coveCurve, foundation as f, layout, wallPieces } from './layout'

test('shell preserves entry/window openings and has positive solid dimensions', () => {
  const pieces = wallPieces()
  expect(pieces.every((piece) => piece.size.every((value) => value > 0))).toBe(true)
  const entry = layout.door
  for (const piece of pieces.filter((wall) => wall.id.startsWith('front') || wall.id === 'entry-header')) {
    const crossesEntry = piece.position[0] - piece.size[0] / 2 < entry.x + entry.width / 2 - 1e-6 && piece.position[0] + piece.size[0] / 2 > entry.x - entry.width / 2 + 1e-6
    if (crossesEntry) expect(piece.position[1] - piece.size[1] / 2).toBeGreaterThanOrEqual(entry.height - 1e-6)
  }
  for (const window of f.windows) {
    expect(window.start).toBeGreaterThanOrEqual(0)
    expect(window.end).toBeLessThanOrEqual(layout.room.depth)
    expect(window.sill + window.height).toBeLessThanOrEqual(layout.room.height)
    expect(window.wall).toBe('right')
  }
})

test('rounded ceiling and LED loops close inside the room and leave a real recess', () => {
  for (const inset of [f.ceiling.coveLip, f.ceiling.ledInset]) {
    const curve = coveCurve(layout.room.height, inset)
    expect(curve.getPoint(0).distanceTo(curve.getPoint(1))).toBeLessThan(0.00001)
    for (const point of curve.getPoints(f.ceiling.segments)) {
      expect(point.x).toBeGreaterThan(0)
      expect(point.x).toBeLessThan(layout.room.width)
      expect(point.z).toBeLessThan(0)
      expect(point.z).toBeGreaterThan(-layout.room.depth)
    }
  }
  const { room, recess } = ceilingShapes()
  expect(room.holes).toHaveLength(1)
  const geometry = new ShapeGeometry(room)
  const points = geometry.getAttribute('position')
  let area = 0
  const index = geometry.getIndex()!
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)] as [number, number, number]
    area += Math.abs((points.getX(b) - points.getX(a)) * (points.getY(c) - points.getY(a)) - (points.getY(b) - points.getY(a)) * (points.getX(c) - points.getX(a))) / 2
  }
  expect(area).toBeGreaterThan(0)
  expect(area).toBeLessThan(layout.room.width * layout.room.depth * 0.75)
  expect(recess.getPoints().length).toBeGreaterThan(20)
  geometry.dispose()
})

test('column profile and lighting respect the estimated geometry and render budget', () => {
  for (const column of layout.columns) {
    const points = columnShape(column.width, column.depth, true).getPoints()
    expect(points.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y))).toBe(true)
  }
  expect(f.render.dpr[1]).toBeLessThanOrEqual(1.5)
  expect(f.render.shadowMapSize).toBeLessThanOrEqual(1024)
  expect(f.lighting.cove.temperatureK).toBeGreaterThanOrEqual(2800)
  expect(f.lighting.cove.temperatureK).toBeLessThanOrEqual(3000)
  expect(f.fixtures.spots.activeGroups.length + f.fixtures.pendants.activeIndices.length).toBeLessThanOrEqual(6)
})
