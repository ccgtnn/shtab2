import type {DeathKind} from '../../animation/death.ts'
import {views} from './library.ts'
import {CanvasBrush,css} from './brush.ts'
import {triangles} from './mesh.ts'

type Pen=CanvasRenderingContext2D
const radius=142,size=448/radius
function scene(base:HTMLCanvasElement,kind:DeathKind){
  const layers:((c:Pen)=>void)[]=[]
  let colored:HTMLCanvasElement|undefined,lastTint=0
  function texture(tint:number){
    if(tint===0xffffff)return base
    if(colored&&lastTint===tint)return colored
    lastTint=tint
    colored??=document.createElement('canvas')
    colored.width=colored.height=448
    const c=colored.getContext('2d')!
    c.drawImage(base,0,0,448,448)
    c.globalCompositeOperation='multiply'
    c.fillStyle=css(tint)
    c.fillRect(0,0,448,448)
    c.globalCompositeOperation='destination-in'
    c.drawImage(base,0,0,448,448)
    return colored
  }
  const update=views[kind]({
    graphics(){
      const brush=new CanvasBrush()
      layers.push(c=>brush.paint(c))
      return brush
    },
    portrait(mask){
      const clip=mask instanceof CanvasBrush?mask:undefined
      if(clip)clip.masked=true
      let scale=1
      const image={visible:true,alpha:1,tint:0xffffff,y:0,blendMode:'normal',scale:{set(n:number){scale=n*140.5}}}
      layers.push(c=>{
        if(!image.visible||image.alpha<=0)return
        c.save()
        clip?.clip(c)
        c.globalAlpha*=image.alpha
        if(image.blendMode==='add')c.globalCompositeOperation='lighter'
        c.translate(0,image.y)
        c.scale(scale,scale)
        c.drawImage(texture(image.tint),-size/2,-size/2,size,size)
        c.restore()
      })
      return image
    },
    mesh(vertices,uvs,indices){
      const draw=triangles(vertices,uvs,indices)
      let x=0,y=0
      const mesh={visible:true,alpha:1,tint:0xffffff,rotation:0,autoUpdate:true,
        position:{set(a:number,b:number){x=a;y=b}}}
      layers.push(c=>{
        if(!mesh.visible||mesh.alpha<=0)return
        c.save()
        c.globalAlpha*=mesh.alpha
        c.translate(x,y)
        c.rotate(mesh.rotation)
        draw(c,texture(mesh.tint),size)
        c.restore()
      })
      return mesh
    }
  })
  return {kind,paint(c:Pen,t:number,count:number){
    update(t,count)
    c.save()
    c.scale(radius,radius)
    for(const layer of layers)layer(c)
    c.restore()
  }}
}
const cache=new WeakMap<HTMLCanvasElement,ReturnType<typeof scene>>()
export function sandboxDeath(c:Pen,base:HTMLCanvasElement,kind:DeathKind,t:number,count:number){
  let view=cache.get(base)
  if(view?.kind!==kind){
    view=scene(base,kind)
    cache.set(base,view)
  }
  view.paint(c,t,count)
}
