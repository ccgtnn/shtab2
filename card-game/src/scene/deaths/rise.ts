import type {Texture} from 'pixi.js'
import {clamp} from '../../animation/death.ts'
import {dust,ghost} from '../../animation/afterlife.ts'
import {DeathView} from './view.ts'

export class Ascension extends DeathView{
  private original
  private spirit
  constructor(texture:Texture){
    super()
    this.original=this.portrait(texture)
    this.spirit=this.portrait(texture)
    this.spirit.tint=0xffe7aa
    this.spirit.blendMode='add'
    this.addChild(this.light)
  }
  update(t:number,count:number){
    const g=this.light.clear(),pose=ghost(t)
    this.original.alpha=pose.original
    this.spirit.y=pose.y
    this.spirit.alpha=pose.alpha
    this.spirit.scale.set(pose.scale/140.5)
    const flash=Math.sin(Math.PI*clamp(t/.32))
    g.circle(0,0,1).fill({color:0xffde85,alpha:.49*flash})
    if(pose.alpha>0){
      g.circle(0,pose.y,pose.scale).stroke({width:.085,color:0xffdf84,alpha:pose.alpha*.65})
      for(let i=-2;i<=2;i++){
        const x=i*.28,h=1.54-.18*Math.abs(i)
        g.poly([x-.04,.35,x+.04,.35,x+.14,pose.y-h,x-.14,pose.y-h])
          .fill({color:0xffefbe,alpha:pose.alpha*.21})
      }
    }
    for(let i=0;i<count;i++){
      const {x,y,alpha}=dust('rise',i,t)
      if(alpha>.001)g.circle(x,y,.017+.013*alpha).fill({color:0xffdb70,alpha})
    }
  }
}
