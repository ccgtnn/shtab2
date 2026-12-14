import {Graphics,type Texture} from 'pixi.js'
import {burnLine,mote,clamp} from '../../animation/death.ts'
import {DeathView} from './view.ts'

export class Burn extends DeathView{
  private image
  private stencil=new Graphics()
  constructor(texture:Texture){
    super()
    this.image=this.portrait(texture)
    this.image.mask=this.addChild(this.stencil)
    this.addChild(this.light)
  }
  update(t:number,count:number){
    const g=this.light.clear()
    const mask=this.stencil.clear()
    mask.moveTo(-1.05,-1.05)
    for(let j=0;j<=36;j++){
      const x=j/18-1,y=burnLine(x,t)
      mask.lineTo(x,y)
      if(x*x+y*y<=1){
        const fade=1-clamp((t-.64)/.36)
        g.circle(x,y,.139).fill({color:0xff470a,alpha:.22*fade})
        g.circle(x,y,.046).fill({color:0xffe994,alpha:.95*fade})
      }
    }
    mask.lineTo(1.05,-1.05).closePath().fill(0xffffff)
    g.circle(0,-.74,.44).fill({color:0xff751b,alpha:.18*clamp(t*2)*(1-t)})
    for(let i=0;i<count;i++){
      const {x,y,alpha}=mote(i,t,'burn')
      if(alpha<=.001)continue
      const r=(.025+i%4*.009)*alpha
      g.circle(x,y,r).fill({color:i%3?0xffab35:0x918585,alpha})
    }
  }
}
