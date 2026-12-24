import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import type { Metrics } from './RenderPipeline'

export default function DebugOverlay({ metrics }: { metrics: RefObject<Metrics> }) {
  const [sample, setSample] = useState({ fps: 0, calls: 0, triangles: 0, dpr: 1 })
  useEffect(() => {
    let previousFrames = metrics.current.frames
    let previousTime = performance.now()
    const timer = setInterval(() => {
      const now = performance.now()
      const current = metrics.current
      const fps = (current.frames - previousFrames) * 1000 / (now - previousTime)
      setSample({ fps: Math.round(fps), calls: current.calls, triangles: current.triangles, dpr: current.dpr })
      previousTime = now
      previousFrames = current.frames
    }, 500)
    return () => clearInterval(timer)
  }, [metrics])
  return <aside data-testid="scene-debug" aria-label="Renderer diagnostics" className="pointer-events-none absolute bottom-4 right-4 rounded-lg bg-black/80 px-4 py-3 font-mono text-xs leading-6 text-white max-sm:bottom-auto max-sm:top-4">
    <p>FPS: {sample.fps}{sample.fps === 0 ? ' (idle)' : ''}</p>
    <p>Draw calls: <span data-testid="draw-calls">{sample.calls}</span> / last frame</p>
    <p>Triangles: {sample.triangles.toLocaleString()}</p>
    <p>DPR: <span data-testid="scene-dpr">{sample.dpr.toFixed(2)}</span></p>
  </aside>
}
