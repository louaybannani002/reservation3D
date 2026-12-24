import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { chairParts, config, placeParts, tableParts } from './parts'
import { createResources } from './resources'
import { layout } from '../scene/layout'

describe('parametric furniture', () => {
  it.each(config.table.variants)('fits $capacity settings on its table without changing inventory', (spec) => {
    const parts = tableParts(spec)
    const mats = parts.filter((p) => p.material === 'mat')
    expect(mats).toHaveLength(spec.capacity)
    expect(parts.filter((p) => p.kind === 'tumbler')).toHaveLength(spec.capacity)
    for (const mat of mats) {
      expect(Math.abs(mat.p[0]) + mat.s[0] / 2).toBeLessThan(spec.width / 2)
      expect(Math.abs(mat.p[2]) + mat.s[2] / 2).toBeLessThan(spec.depth / 2)
      expect(mat.p[1] - mat.s[1] / 2).toBeCloseTo(spec.height)
    }
    expect(layout.tables.every((t) => t.capacity === 4)).toBe(true)
  })
  it('builds finite, positive parts and preserves the exposed gap below chair backs', () => {
    const parts = chairParts()
    for (const p of parts) {
      expect([...p.p, ...p.s, ...p.r].every(Number.isFinite)).toBe(true)
      expect(p.s.every((s) => s > 0)).toBe(true)
    }
    expect(parts.find((p) => p.kind === 'back')!.p[1]).toBeGreaterThan(config.chair.seatHeight)
    expect(parts.filter((p) => p.material === 'tuft').every((p) => p.p[2] < 0)).toBe(true)
  })
  it('shares draw batches regardless of chair count and transforms local coordinates around Y', () => {
    const one = chairParts()
    const multiple = layout.seats.filter((s) => s.kind === 'chair').flatMap((s) => placeParts(one, s))
    const keys = (parts: typeof one) => new Set(parts.map((p) => `${p.kind}:${p.material}`))
    expect(keys(multiple)).toEqual(keys(one))
    const moved = placeParts(one, { x: 3, z: -4, rotation: Math.PI / 2 })
    moved.forEach((p, i) => {
      expect(p.p[0]).toBeCloseTo(3 + one[i]!.p[2])
      expect(p.p[2]).toBeCloseTo(-4 - one[i]!.p[0])
    })
  })
  it('creates reusable bounded geometry with the rounded back facing the seat', () => {
    const resources = createResources()
    for (const geometry of Object.values(resources.geometries)) {
      geometry.computeBoundingBox()
      const size = geometry.boundingBox!.getSize(new Vector3())
      expect([size.x, size.y, size.z].every((v) => v > 0 && Number.isFinite(v))).toBe(true)
    }
    expect(resources.geometries.back.boundingBox!.max.z).toBeCloseTo(0)
    expect(resources.geometries.back.boundingBox!.min.y).toBeCloseTo(0)
    expect(resources.geometries.back.boundingBox!.max.y).toBeCloseTo(1)
    resources.dispose()
  })
})
