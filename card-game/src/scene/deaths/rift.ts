import type {Texture} from 'pixi.js'
import {clamp} from '../../animation/death.ts'
import {dust,split} from '../../animation/afterlife.ts'
import {DeathView,portraitUV} from './view.ts'

const shapes=[-1,1].map(side=>{
  const vertices=new Float32Array([1,-1,-1,1,side,side])
  const indices=new Uint32Array(side<0?[0,1,2]:[0,2,1])
  return {vertices,uv:portraitUV(vertices),side,indices}
})

export class Rift extends DeathView{
  private halves
  constructor(texture:Texture){
    super()
    this.halves=shapes.map(({vertices,uv,side,indices})=>{
      const piece=this.mesh(texture,vertices,uv,indices)
      piece.autoUpdate=false
      return {piece,side}
    })
    this.addChild(this.light)
  }
  update(t:number,count:number){
    const g=this.light.clear()
    const sweep=clamp(t/.16)
    for(const {piece,side} of this.halves){
      const {x,y,angle,alpha}=split(t,side)
      piece.position.set(x,y)
      piece.rotation=angle
      piece.alpha=alpha
      if(!sweep)continue
      const dx=.707*(Math.cos(angle)+Math.sin(angle))
      const dy=.707*(Math.sin(angle)-Math.cos(angle))
      const end=2*sweep-1
      for(const width of [.09,.022]){
        g.moveTo(x-dx,y-dy).lineTo(x+dx*end,y+dy*end)
          .stroke({width,color:width>.05?0x39abff:0xf3ffff,alpha:alpha*(width>.05 ? .25:.88)})
      }
    }
    for(let i=0;i<count;i++){
      const {x,y,alpha}=dust('rift',i,t)
      if(alpha<.001)continue
      const r=.047*alpha
      g.poly([x-r,y,x+r,y-r,x,y+1.6*r]).fill({color:0xbaf4ff,alpha})
    }
  }
}
