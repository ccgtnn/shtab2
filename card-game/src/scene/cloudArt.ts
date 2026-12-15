import {CanvasSource,Texture} from 'pixi.js'

// Two replaceable smoke plates, prepared once before play.
export function cloudArt(){
  return [19,83].map(seed=>{
    const canvas=document.createElement('canvas')
    canvas.width=384
    canvas.height=160
    const ctx=canvas.getContext('2d')!
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    for(let i=0;i<180;i++){
      const u=random()-.5,v=random()-.5
      const x=192+u*272,y=78+v*54+(1-Math.cos(u*6))*9
      const r=(14+random()*34)*(i>110 ? .52:1)
      const g=ctx.createRadialGradient(x,y-r*.27,0,x,y,r)
      const tone=35+Math.round(95*random()*(1-v))
      g.addColorStop(0,'rgba('+tone+','+(tone+8)+','+(tone+36)+',.64)')
      g.addColorStop(.64,'rgba(39,47,84,.43)')
      g.addColorStop(1,'rgba(16,20,44,0)')
      ctx.fillStyle=g
      ctx.fillRect(x-r,y-r,r*2,r*2)
    }
    return new Texture({source:new CanvasSource({resource:canvas,autoGenerateMipmaps:false})})
  })
}
