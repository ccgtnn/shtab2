import {strip} from './silence.ts'

type Context=CanvasRenderingContext2D
function layer(radius:number,density:number,draw:(c:Context)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=Math.ceil(2*radius*density)
  const c=canvas.getContext('2d')!
  c.scale(canvas.width/(2*radius),canvas.width/(2*radius))
  c.translate(radius,radius)
  draw(c)
  const paint=(target:Context)=>target.drawImage(canvas,-radius,-radius,2*radius,2*radius)
  return Object.assign(paint,{source:canvas})
}

// Keep only layers referenced by the current view. Animation parameters stay live.
export function layerCache(){
  const layers=new Map<string,ReturnType<typeof layer>>()
  const used=new Set<string>()
  const strips=new Map<number,HTMLCanvasElement>()
  const densities=new Set<number>()
  function get(key:unknown[],density:number,draw:(c:Context)=>void,radius=188){
    const id=JSON.stringify([density,radius,...key])
    used.add(id)
    if(!layers.has(id))layers.set(id,layer(radius,density,draw))
    return layers.get(id)!
  }
  function links(density:number){
    densities.add(density)
    if(!strips.has(density))strips.set(density,strip(density))
    return strips.get(density)!
  }
  function prune(){
    for(const key of layers.keys())if(!used.has(key))layers.delete(key)
    for(const key of strips.keys())if(!densities.has(key))strips.delete(key)
    used.clear()
    densities.clear()
  }
  return {get,links,prune}
}
