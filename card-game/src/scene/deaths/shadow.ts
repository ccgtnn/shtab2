import {clamp} from '../../animation/death.ts'
import {contour} from '../../animation/elements.ts'
import {type Stage} from './stage.ts'

export function Shadow(stage:Stage){
  const maskShape=stage.graphics()
  const darkness=stage.graphics()
  const image=stage.portrait(maskShape)
  const light=stage.graphics()
  return (t:number,count:number)=>{
    const g=light.clear(),u=clamp((t-.68)/.22)
    const radius=1-.98*u*u
    darkness.clear().circle(0,0,radius).fill({color:0x090616,alpha:1-u*u})
    image.visible=t<.71
    if(image.visible){
      const edge=contour('shadow',t)
      maskShape.clear().poly(edge).fill(0xffffff)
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
