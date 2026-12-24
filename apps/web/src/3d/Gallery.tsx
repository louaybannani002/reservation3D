import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three'
import { layout, tuple } from '../scene/layout'
import Lighting from '../scene/Lighting'
import DebugOverlay from '../scene/DebugOverlay'
import RenderPipeline from '../scene/RenderPipeline'
import type { Metrics } from '../scene/RenderPipeline'
import { ModelResources } from './ModelResources'
import { Banquette, Chair, DiningTable } from './Furniture'
import DividerScreen from './DividerScreen'
import FlutedColumn from './FlutedColumn'
import Bar from './Bar'
import Entrance from './Entrance'
import { config } from './parts'

const names = ['Chair', 'DiningTable', 'Banquette', 'DividerScreen', 'FlutedColumn', 'Bar', 'Entrance'] as const
type Model = typeof names[number]
function Camera({ model }: { model: Model }) {
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  const c = config.gallery
  const extent = { Chair: config.chair.height, DiningTable: config.table.variants[2]!.width, Banquette: layout.banquettes[0]!.width, DividerScreen: layout.divider.height, FlutedColumn: layout.columns[0]!.height, Bar: layout.bar.length, Entrance: config.entrance.width }[model]
  const height = { Chair: config.chair.height, DiningTable: config.table.variants[0]!.height, Banquette: layout.banquettes[0]!.height, DividerScreen: layout.divider.height, FlutedColumn: layout.columns[0]!.height, Bar: config.bar.shelfHeight, Entrance: config.entrance.height }[model]
  useEffect(() => {
    const side = model === 'Bar' ? -1 : 1
    camera.position.set(side * extent * c.fit * c.camera[0]! / c.camera[2]!, height / 2 + extent * c.fit * c.camera[1]! / c.camera[2]!, extent * c.fit)
    camera.lookAt(0, height / 2, 0)
    invalidate()
  }, [camera, c, extent, height, model, invalidate])
  return <OrbitControls key={model} makeDefault enableDamping={false} target={[0, height / 2, 0]} minDistance={c.minDistance} maxDistance={c.maxDistance} />
}

export default function Gallery() {
  const [model, setModel] = useState<Model>('Chair')
  const [capacity, setCapacity] = useState(4)
  const [mobile, setMobile] = useState(false)
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const metrics = useRef<Metrics>({ frames: 0, calls: 0, triangles: 0, dpr: 1 })
  const onReady = useCallback(() => setReady(true), [])
  const c = config.gallery
  return <main className="flex h-dvh min-h-[600px] flex-col bg-stone-100 text-stone-900">
    <header className="flex flex-wrap items-center gap-4 border-b p-4">
      <div><a href="/walkthrough" className="text-sm underline">Restaurant preview</a><h1 className="font-serif text-2xl">Component gallery</h1></div>
      <label>Component <select aria-label="Component" className="rounded border bg-white p-2" value={model} onChange={(e) => setModel(e.target.value as Model)}>{names.map((name) => <option key={name}>{name}</option>)}</select></label>
      {model === 'DiningTable' && <label>Seats <select aria-label="Seats" className="rounded border bg-white p-2" value={capacity} onChange={(e) => setCapacity(Number(e.target.value))}>{config.table.variants.map((v) => <option key={v.capacity}>{v.capacity}</option>)}</select></label>}
      {model === 'DividerScreen' && <label><input type="checkbox" checked={mobile} onChange={(e) => setMobile(e.target.checked)} /> Mobile divider</label>}
      {model === 'Entrance' && <button className="rounded border p-2" aria-pressed={open} onClick={() => setOpen(!open)}>{open ? 'Close doors' : 'Open doors'}</button>}
    </header>
    <div className="relative min-h-0 flex-1" data-testid="gallery" data-ready={ready} data-model={model}>
      <Canvas aria-label={`${model} isolated 3D preview`} camera={{ position: tuple(c.camera), fov: c.fov, near: c.near, far: c.far }} dpr={[1, 1.5]} frameloop="demand"
        gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, outputColorSpace: SRGBColorSpace }} fallback={<p role="alert">WebGL 2 is required for the component gallery.</p>}>
        <color attach="background" args={[c.background]} />
        <Suspense fallback={null}>
          <ModelResources>
            {model === 'Chair' && <Chair />}
            {model === 'DiningTable' && <DiningTable spec={config.table.variants.find((v) => v.capacity === capacity)!} />}
            {model === 'Banquette' && <Banquette spec={layout.banquettes[0]!} />}
            {model === 'DividerScreen' && <DividerScreen spec={layout.divider} mobile={mobile} />}
            {model === 'FlutedColumn' && <FlutedColumn spec={layout.columns[0]!} />}
            {model === 'Bar' && <Bar spec={layout.bar} />}
            {model === 'Entrance' && <Entrance spec={layout.door} open={open} />}
          </ModelResources>
          <Lighting mode="day" fixtures={false} />
          <directionalLight position={tuple(c.lightPosition)} intensity={c.lightIntensity} />
          <Camera model={model} />
          <RenderPipeline low metrics={metrics} onReady={onReady} />
        </Suspense>
      </Canvas>
      {!ready && <p role="status" className="pointer-events-none absolute bottom-4 left-4">Preparing component…</p>}
      <DebugOverlay metrics={metrics} />
    </div>
    <footer className="border-t px-4 py-2 text-sm">ESTIMATED dimensions · Drag to orbit, scroll to zoom · Gallery variants do not change bookable inventory.</footer>
  </main>
}
