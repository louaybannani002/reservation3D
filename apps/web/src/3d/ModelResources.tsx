import { useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Context, createResources } from './resources'
import { travertineTextures } from '../scene/travertine'
import { config } from './parts'

export function ModelResources({ children }: { children: ReactNode }) {
  const value = useMemo(() => {
    const resources = createResources()
    const stone = travertineTextures()
    stone.map.repeat.set(config.entrance.stoneRepeatX, config.entrance.stoneRepeatY)
    resources.materials.stone.map = stone.map
    const dispose = resources.dispose
    return { ...resources, dispose() { stone.dispose(); dispose() } }
  }, [])
  useEffect(() => () => value.dispose(), [value])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
