import { defaults } from './scene/aim.ts'
import { presets } from './animation/presets.ts'

export function createSettings(){
  const settings=structuredClone(presets)
  const style={...defaults}
  return {
    settings,style,
    resetAim(){Object.assign(style,defaults)},
    resetImpact(key:keyof typeof presets){settings[key]={...presets[key]}},
  }
}
