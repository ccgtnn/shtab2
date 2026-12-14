import {Graphics,type Texture} from 'pixi.js'
import {clamp} from '../../animation/death.ts'
import {contour} from '../../animation/elements.ts'
import {DeathView} from './view.ts'

export class Shadow extends DeathView{
  private image
  private maskShape=new Graphics()
  private darkness=this.addChild(new Graphics())
  constructor(texture:Texture){
    super()
    this.image=this.portrait(texture)
    this.image.mask=this.addChild(this.maskShape)
    this.addChild(this.light)
  }
  update(t:number,count:number){
    const g=this.light.clear(),u=clamp((t-.68)/.22)
    const radius=1-.98*u*u
    this.darkness.clear().circle(0,0,radius).fill({color:0x090616,alpha:1-u*u})
    this.image.visible=t<.71
    if(this.image.visible){
      const edge=contour('shadow',t)
      this.maskShape.clear().poly(edge).fill(0xffffff)
      const shade=clamp(t/.19)
      g.poly(edge).stroke({color:0x190e2d,width:.19,alpha:.53*shade})
      g.poly(edge).stroke({color:0x080411,width:.065,alpha:.88*shade})
    }
    const smoke=clamp((t-.54)/.46)
    if(!smoke)return
    for(let i=0;i<count;i++){
      const a=i*2.4,d=.22+smoke*(.48+.15*(i%5))
      const x=Math.cos(a)*d+.08*Math.sin(a+smoke*6),y=Math.sin(a)*d-.74*smoke
      const r=(.09+.033*(i%4))*(1+smoke)
      const alpha=Math.sin(Math.PI*smoke)*.28
      g.circle(x,y,r*1.38).fill({color:0x321d4a,alpha:alpha*.45})
      g.circle(x,y,r).fill({color:0x0b071b,alpha})
    }
  }
}
