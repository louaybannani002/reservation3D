import { createContext, useContext } from 'react'
import { BoxGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, LatheGeometry, MeshStandardMaterial, Shape, SphereGeometry, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { config } from './parts'
import type { MaterialName } from './parts'

export function createResources() {
  const c = config.chair
  const shape = new Shape()
  shape.absellipse(0, 0, .5, .5, 0, Math.PI, false, 0)
  shape.absellipse(0, 0, .5 - c.backThickness / c.width, .5 - c.backThickness / c.depth, Math.PI, 0, true, 0)
  shape.closePath()
  const back = new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: config.detail.curveSegments })
  back.rotateX(-Math.PI / 2)
  const wall = config.table.glassWall / (config.table.glassRadius * 2)
  const geometries = {
    box: new BoxGeometry(), soft: new RoundedBoxGeometry(1, 1, 1, config.detail.roundedSegments, config.table.cornerRadius),
    sphere: new SphereGeometry(.5, config.detail.radialSegments, config.detail.radialSegments / 2),
    cylinder: new CylinderGeometry(.5, .5, 1, config.detail.radialSegments), back,
    tumbler: new LatheGeometry([new Vector2(0, 0), new Vector2(.5, 0), new Vector2(.5, 1), new Vector2(.5 - wall, 1), new Vector2(.5 - wall, wall), new Vector2(0, wall)], config.detail.radialSegments),
  }
  const materials = Object.fromEntries(Object.entries(config.materials).map(([key, value]) => [key, new MeshStandardMaterial({ ...value, side: DoubleSide })])) as Record<MaterialName, MeshStandardMaterial>
  return { geometries, materials, dispose() { Object.values(geometries).forEach((g) => g.dispose()); Object.values(materials).forEach((m) => m.dispose()) } }
}
export const Context = createContext<ReturnType<typeof createResources> | null>(null)
export function useModelResources() {
  const value = useContext(Context)
  if (!value) throw new Error('Models require ModelResources.')
  return value
}
