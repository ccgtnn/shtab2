import { defaults } from './scene/aim.ts'
import { routeDefaults } from './animation/route.ts'
import { presets } from './animation/presets.ts'

export function createSettings(){
  const settings=structuredClone(presets)
  const routes={light:{...routeDefaults},medium:{...routeDefaults},heavy:{...routeDefaults}}
  const style={...defaults}
  return {
    settings,style,routes,
    resetAim(){Object.assign(style,defaults)},
    resetImpact(key:keyof typeof presets){
      settings[key]={...presets[key]}
      routes[key]={...routeDefaults}
    },
  }
}
