import type {targeting} from './targeting.ts'

// Keep the pointer surface below controls. Only the transparent guide goes above.
export function aimLayer(canvas:HTMLCanvasElement,aim:ReturnType<typeof targeting>){
  const top=document.createElement('canvas')
  top.id='aimLayer'
  top.setAttribute('aria-hidden','true')
  top.hidden=true
  canvas.parentElement!.append(top)
  const c=top.getContext('2d')!
  return (time:number,dt:number,dpr:number)=>{
    if(aim.selected===undefined){
      if(!top.hidden){top.hidden=true;top.width=top.height=1}
      return
    }
    if(top.width!==canvas.width)top.width=canvas.width
    if(top.height!==canvas.height)top.height=canvas.height
    top.hidden=false
    c.resetTransform()
    c.clearRect(0,0,top.width,top.height)
    c.setTransform(dpr,0,0,dpr,0,0)
    aim.draw(c,time,dt)
  }
}
