import type {Texture} from 'pixi.js'
import {clamp} from '../../animation/death.ts'
import {dust,vortex,vortexIndices,vortexSize} from '../../animation/afterlife.ts'
import {DeathView,portraitUV} from './view.ts'

const uv=portraitUV(vortex(new Float32Array(vortexSize),0))

export class Singularity extends DeathView{
  private vertices=new Float32Array(vortexSize)
  private disc
  constructor(texture:Texture){
    super()
    this.disc=this.mesh(texture,this.vertices,uv,vortexIndices)
    this.addChild(this.light)
  }
  update(t:number,count:number){
    const g=this.light.clear()
    this.disc.visible=t<.78
    if(this.disc.visible){
      vortex(this.vertices,t)
      const core=.32*clamp(t/.32)*(1-clamp((t-.62)/.16)**2)
      if(core>0){
        g.circle(0,0,core*1.9).fill({color:0x861dff,alpha:.32})
        g.circle(0,0,core*1.24).fill({color:0xda80ff,alpha:.75})
        g.circle(0,0,core).fill(0x080313)
      }
      for(let i=0;i<count;i++){
        const {x,y,alpha}=dust('void',i,t)
        if(alpha>.001)g.circle(x,y,.036*alpha).fill({color:i%2?0xdb97ff:0x9c6aff,alpha})
      }
    }else{
      const u=clamp((t-.78)/.22),r=.04+1.27*u*(2-u)
      g.circle(0,0,r).stroke({width:.16,color:0x8529ff,alpha:.42*(1-u)})
      g.circle(0,0,r).stroke({width:.042,color:0xf2c0ff,alpha:1-u})
    }
  }
}
