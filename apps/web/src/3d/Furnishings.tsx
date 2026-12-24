import { layout } from '../scene/layout'
import { Banquette, FurnitureInstances } from './Furniture'
import DividerScreen from './DividerScreen'
import Bar from './Bar'

const chairs = layout.seats.filter((seat) => seat.kind === 'chair')
export default function Furnishings({ mobile }: { mobile: boolean }) {
  return <group name="restaurant-furnishings">
    <FurnitureInstances chairs={chairs} tables={layout.tables} />
    {layout.banquettes.map((bench) => <group key={bench.id} position={[bench.x, 0, bench.z]} rotation={[0, bench.rotation, 0]}><Banquette spec={bench} /></group>)}
    <group position={[layout.divider.x, 0, layout.divider.z]} rotation={[0, layout.divider.rotation, 0]}><DividerScreen spec={layout.divider} mobile={mobile} /></group>
    <group position={[layout.bar.x, 0, layout.bar.z]} rotation={[0, layout.bar.rotation, 0]}><Bar spec={layout.bar} rear={false} pendants={false} /></group>
  </group>
}
