import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { HalfFloatType, Vector2, WebGLRenderTarget } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { foundation } from './layout'

export type Metrics = { frames: number; calls: number; triangles: number; dpr: number }
export default function RenderPipeline({ low, metrics, onReady }: { low: boolean; metrics: RefObject<Metrics>; onReady: () => void }) {
  const { gl, scene, camera, size, viewport, invalidate } = useThree()
  const composer = useRef<EffectComposer | null>(null)
  const ready = useRef(false)
  useEffect(() => {
    if (low) return
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 2 })
    const pipeline = new EffectComposer(gl, target)
    const render = new RenderPass(scene, camera)
    const config = foundation.render.bloom
    const bloom = new UnrealBloomPass(new Vector2(1, 1), config.strength, config.radius, config.threshold)
    const output = new OutputPass()
    pipeline.addPass(render)
    pipeline.addPass(bloom)
    pipeline.addPass(output)
    composer.current = pipeline
    invalidate()
    return () => { composer.current = null; bloom.dispose(); output.dispose(); render.dispose(); pipeline.dispose() }
  }, [gl, scene, camera, low, invalidate])
  useEffect(() => {
    composer.current?.setPixelRatio(viewport.dpr)
    composer.current?.setSize(size.width, size.height)
    invalidate()
  }, [size.width, size.height, viewport.dpr, low, invalidate])
  // R3F's imperative frame callback owns renderer counters and this diagnostics
  // ref. Neither mutation changes React props/state used to render the scene.
  /* eslint-disable react-hooks/immutability */
  useFrame((_state, delta) => {
    // Include the main render, shadow pass and postprocessing in draw-call stats.
    const autoReset = gl.info.autoReset
    gl.info.autoReset = false
    gl.info.reset()
    if (composer.current && !low) composer.current.render(delta)
    else gl.render(scene, camera)
    metrics.current.frames++
    metrics.current.calls = gl.info.render.calls
    metrics.current.triangles = gl.info.render.triangles
    metrics.current.dpr = viewport.dpr
    gl.info.autoReset = autoReset
    if (!ready.current) { ready.current = true; onReady() }
  }, 1)
  /* eslint-enable react-hooks/immutability */
  return null
}
