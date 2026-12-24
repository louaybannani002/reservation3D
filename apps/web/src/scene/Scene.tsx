import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { ACESFilmicToneMapping, PCFShadowMap, SRGBColorSpace } from 'three'
import { foundation as f, tuple } from './layout'
import type { LightingMode } from './layout'
import Lighting from './Lighting'
import Navigation from './Navigation'
import RenderPipeline from './RenderPipeline'
import type { Metrics } from './RenderPipeline'
import DebugOverlay from './DebugOverlay'
import { ModelResources } from '../3d/ModelResources'
import Furnishings from '../3d/Furnishings'

const Building = lazy(() => import('./Building'))
class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() {
    if (this.state.failed) return <div role="alert" className="grid h-full place-content-center gap-4 p-8 text-center">
      <p>The 3D view could not start. Try a browser with WebGL 2 enabled.</p><a className="underline" href="/reservations">View seat availability</a>
    </div>
    return this.props.children
  }
}

function ContextMonitor({ onLost }: { onLost: () => void }) {
  const gl = useThree((state) => state.gl)
  useEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', onLost)
    return () => canvas.removeEventListener('webglcontextlost', onLost)
  }, [gl, onLost])
  return null
}

export default function Scene() {
  const [mode, setMode] = useState<LightingMode>('day')
  const [low, setLow] = useState(() => window.matchMedia('(max-width: 767px), (pointer: coarse)').matches)
  const [debug, setDebug] = useState(import.meta.env.DEV || new URLSearchParams(window.location.search).get('debug') === '1')
  const [ready, setReady] = useState(false)
  const [lost, setLost] = useState(false)
  const [failed, setFailed] = useState(false)
  const [visible, setVisible] = useState(document.visibilityState !== 'hidden')
  const [viewKey, setViewKey] = useState(0)
  const [resetVersion, setResetVersion] = useState(0)
  const metrics = useRef<Metrics>({ frames: 0, calls: 0, triangles: 0, dpr: 1 })
  const onReady = useCallback(() => setReady(true), [])
  const onFailure = useCallback(() => setFailed(true), [])
  const onLost = useCallback(() => setLost(true), [])
  useEffect(() => {
    const update = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return <main className="flex h-dvh min-h-[600px] flex-col bg-stone-100 text-stone-900">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-300 px-5 py-3">
      <div><a href="/" className="text-xs uppercase tracking-widest text-teal-900">L&apos;Aromate · Sousse</a><h1 className="font-serif text-xl">Inside the restaurant</h1></div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-2">Lighting<select className="rounded border bg-white p-2" value={mode} onChange={(event) => setMode(event.target.value as LightingMode)}><option value="day">Daylight</option><option value="evening">Evening</option></select></label>
        <label className="flex items-center gap-1 rounded border p-2"><input type="checkbox" checked={low} onChange={(event) => setLow(event.target.checked)} />Low power</label>
        <button className="rounded border p-2" onClick={() => {
          if (failed || lost) { setFailed(false); setLost(false); setReady(false); setViewKey((value) => value + 1) }
          else setResetVersion((value) => value + 1)
        }}>Reset view</button>
        <button className="rounded border p-2" aria-pressed={debug} onClick={() => setDebug(!debug)}>Debug</button>
      </div>
    </header>
    <div className="relative min-h-0 flex-1" data-testid="scene-container" data-ready={ready}>
      <SceneBoundary key={viewKey} onFailure={onFailure}>
        <Canvas key={viewKey} aria-label="Interactive restaurant interior" camera={{ position: tuple(f.view.position), fov: f.view.fov, near: f.view.near, far: f.view.far }}
          dpr={low ? 1 : [f.render.dpr[0]!, f.render.dpr[1]!]} frameloop={visible ? 'demand' : 'never'} shadows={low ? false : { type: PCFShadowMap }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: f.render.exposure, outputColorSpace: SRGBColorSpace }}
          fallback={<p role="alert" className="p-8">WebGL 2 is unavailable. <a href="/reservations" className="underline">View seat availability</a></p>}>
          <ContextMonitor onLost={onLost} />
          <color attach="background" args={[f.lighting.background[mode]]} />
          <Suspense fallback={null}>
            <ModelResources><Building mode={mode} /><Furnishings mobile={low} /></ModelResources><Lighting mode={mode} /><Navigation resetVersion={resetVersion} />
            <RenderPipeline low={low} metrics={metrics} onReady={onReady} />
          </Suspense>
        </Canvas>
      </SceneBoundary>
      {!ready && !failed && <div role="status" className="pointer-events-none absolute inset-0 grid place-content-center bg-stone-100/95 text-center"><p className="font-serif text-2xl">Opening L&apos;Aromate…</p><p className="mt-2 text-sm">Preparing the room and materials</p></div>}
      {lost && <div role="alert" className="absolute inset-0 grid place-content-center gap-3 bg-stone-100 p-8 text-center"><p>The graphics connection was interrupted.</p><button className="rounded border p-2" onClick={() => { setLost(false); setReady(false); setViewKey((value) => value + 1) }}>Reload 3D view</button></div>}
      {debug && <DebugOverlay metrics={metrics} />}
      <div className="pointer-events-none absolute bottom-4 left-4 max-w-64 rounded-lg bg-white/90 px-4 py-3 text-xs leading-5 shadow-sm">
        <p>Drag to look around · scroll to move closer</p><p>Two fingers to pan on touch screens</p><p className="mt-1 text-stone-600">Estimated furnished preview. Seat selection is coming next.</p>
      </div>
    </div>
  </main>
}
