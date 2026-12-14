import {Graphics,type Texture} from 'pixi.js'
import {clamp} from '../../animation/death.ts'
import {contour,drop} from '../../animation/elements.ts'
import {DeathView} from './view.ts'

export class BloodMist extends DeathView{
  private image
  private maskShape=new Graphics()
  constructor(texture:Texture){
    super()
    this.image=this.portrait(texture)
    this.image.mask=this.addChild(this.maskShape)
    this.addChild(this.light)
  }
  update(t:number,count:number){
    const g=this.light.clear(),u=clamp((t-.28)/.72)
    const pulse=Math.sin(Math.PI*clamp(t/.4))**2
    this.image.alpha=1-clamp((t-.28)/.29)
    this.maskShape.clear().poly(contour('blood',t)).fill(0xffffff)
    g.circle(0,0,1).fill({color:0xb00238,alpha:.66*pulse})
    const fog=clamp((t-.16)/.22)*(1-u*u)
    for(let i=0;i<9;i++){
      const a=i*2.4,d=(.16+.12*(i%3))*(1+u)
      const x=Math.cos(a)*d,y=Math.sin(a)*d-.23*u
      const r=.31+.19*u+.08*(i%3)
      g.circle(x,y,r*1.32).fill({color:0x500626,alpha:.14*fog})
      g.circle(x,y,r).fill({color:i%2?0x92002f:0x490b2c,alpha:.32*fog})
    }
    if(!u)return
    for(let i=0;i<count;i++){
      const {x,y,size,alpha}=drop(i,u)
      g.circle(x,y,size).fill({color:i%3?0x9f0636:0xe11b51,alpha})
      if(size>.055)g.circle(x-size*.21,y-size*.34,size*.28).fill({color:0xff7791,alpha:.7*alpha})
    }
  }
}
