import {cells,mote,clamp} from '../../animation/death.ts'
import {type Stage} from './stage.ts'

// A fixed polygon avoids coarse tessellation of the unit-radius halo.
const ring=Array.from({length:48},(_,i)=>[Math.cos(i*Math.PI/24),Math.sin(i*Math.PI/24)]).flat()
export function Mist(stage:Stage){
  const stencil=stage.graphics()
  const image=stage.portrait(stencil)
  const light=stage.graphics()
  return (t:number,count:number)=>{
    const g=light.clear()
    const mask=stencil.clear()
    let visible=false
    for(const cell of cells){
      const size=clamp((cell.until-t)*7)/6
      if(size<=0)continue
      visible=true
      mask.rect(cell.x+1/12-size/2,cell.y+1/12-size/2,size,size)
    }
    if(visible)mask.fill(0xffffff)
    image.visible=visible
    const glow=Math.sin(Math.PI*t)**.6
    g.poly(ring).stroke({width:.16,color:0x6740ff,alpha:.35*glow})
    g.poly(ring).stroke({width:.035,color:0x96fff9,alpha:glow})
    for(let i=0;i<count;i++){
      const {x,y,alpha}=mote(i,t,'mist')
      if(alpha<=.001)continue
      const r=(.025+i%4*.009)*alpha
      g.moveTo(x,y).lineTo(x*.96,y+.16*alpha).stroke({color:0x9380ff,width:r,alpha:.52*alpha})
      g.circle(x,y,r).fill({color:0xaffffc,alpha})
    }
  }
}
