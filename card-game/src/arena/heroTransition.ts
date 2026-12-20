import type {HeroSample} from '../animation/heroChanges.ts'
import {paintChange} from '../scene/heroChange.ts'
import {cropHero,portraitRadius,changeShake} from '../heroes/render.ts'
import {frameRadius} from '../heroes/markers.ts'
import type {Settings} from '../heroes/settings.ts'
import {stateLayer} from '../scene/states/index.ts'

// A layer lasts until the midpoint or a stat change. Keep the badges above the particles.
export function heroTransition(pen:CanvasRenderingContext2D,overlay:HTMLCanvasElement,
  image:HTMLImageElement|HTMLCanvasElement,look:Settings){
  const radius=portraitRadius(look)
  const crop=document.createElement('canvas')
  crop.width=crop.height=544
  cropHero(crop,image,radius)
  const canvas=pen.canvas
  const result=(canvas.cloneNode() as HTMLCanvasElement).getContext('2d')!
  const frozen=look.freeze?stateLayer(look,{},0):undefined
  const matrix=pen.getTransform()
  const half=canvas.width/2,scale=matrix.a
  return (sample:NonNullable<HeroSample['frame']>,settings:Settings)=>{
    result.resetTransform()
    result.clearRect(0,0,canvas.width,canvas.height)
    result.setTransform(matrix)
    changeShake(result,sample,settings)
    const extent=half/scale
    result.drawImage(canvas,-extent,-extent,2*extent,2*extent)
    paintChange(result,crop,0,-8,radius,sample,settings)
    frozen?.(result,0,-8,frameRadius,0)
    result.drawImage(overlay,-extent,-extent,2*extent,2*extent)
    return result.canvas
  }
}
