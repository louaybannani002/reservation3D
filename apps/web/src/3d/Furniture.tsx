import { useMemo } from 'react'
import { layout } from '../scene/layout'
import Batch from './Batch'
import { chairParts, config, part, placeParts, tableParts } from './parts'
import type { Placement, TableSpec } from './parts'

export function Chair({ spec = config.chair }: { spec?: typeof config.chair }) {
  const parts = useMemo(() => chairParts(spec), [spec])
  return <Batch parts={parts} />
}
export function DiningTable({ spec }: { spec: Pick<TableSpec, 'width' | 'depth' | 'height' | 'capacity'> }) {
  const parts = useMemo(() => tableParts(spec), [spec])
  return <Batch parts={parts} />
}
export function FurnitureInstances({ chairs, tables }: { chairs: Placement[]; tables: TableSpec[] }) {
  const parts = useMemo(() => [...chairs.flatMap((p) => placeParts(chairParts(), p)), ...tables.flatMap((t) => placeParts(tableParts(t), t))], [chairs, tables])
  return <Batch parts={parts} />
}
export function Banquette({ spec }: { spec: Pick<typeof layout.banquettes[number], 'width' | 'height' | 'depth'> }) {
  const c = config.banquette
  const parts = useMemo(() => [
    part('box', 'wood', [0, c.plinthHeight / 2, 0], [spec.width, c.plinthHeight, spec.depth]),
    part('box', 'bench', [0, (c.seatHeight - c.seatThickness + c.plinthHeight) / 2, 0], [spec.width, c.seatHeight - c.seatThickness - c.plinthHeight, spec.depth]),
    ...[-1, 1].flatMap((sign) => [
      part('soft', 'bench', [sign * spec.width / 4, c.seatHeight - c.seatThickness / 2, c.backThickness / 2], [spec.width / 2 - c.seam, c.seatThickness, spec.depth - c.backThickness]),
      part('soft', 'bench', [sign * spec.width / 4, (spec.height + c.seatHeight) / 2, -(spec.depth - c.backThickness) / 2], [spec.width / 2 - c.seam, spec.height - c.seatHeight, c.backThickness]),
    ]),
  ], [c, spec])
  return <Batch parts={parts} />
}
