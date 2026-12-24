import { Shape } from 'three'

export function archShape(width: number, bottom: number, crown: number) {
  const radius = width / 2
  const s = new Shape()
  s.moveTo(-radius, bottom)
  s.lineTo(radius, bottom)
  s.lineTo(radius, crown - radius)
  s.absarc(0, crown - radius, radius, 0, Math.PI, false)
  s.closePath()
  return s
}
