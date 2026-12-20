import {impact} from '../animation/summon.ts'
import {fade,light,noise,tau,type Pen} from '../summon/stage.ts'
import {halo} from '../summon/effects.ts'

export type FlameArt={trail:HTMLCanvasElement,burst:HTMLCanvasElement}

// Shared phase F. The caller owns the portrait and any preceding card burn.
export function rebirthFire(c:Pen,fx:FlameArt,r:number,t:number,strength:number,portrait:(rise:number)=>void){
  const hit=impact.F,u=(t-hit)/(1-hit)
  const fire=fade(t,.21,.49)*(1-fade(t,.63,.89))
  for(const front of [false,true]){
    for(let i=0;i<12;i++){
      const angle=i*tau/12+t*13
      if((Math.sin(angle)>0)!==front)continue
      const d=r*(1.45-.66*fire+.22*Math.sin(t*16+i))
      light(c,fx.trail,Math.cos(angle)*d,Math.sin(angle)*d*.65+r*(.48-i*.11),
        r*2.1,r*.91,fire*strength*(front ? .48:.85),angle+1.1)
    }
    if(!front&&t>.36){
      const rise=fade(t,.36,hit)
      portrait(rise)
    }
  }
  if(u<0)return
  const d=r*(2.4+u*5)
  light(c,fx.burst,0,0,d,d,(1-fade(u,.04,.55))*strength)
  for(let i=0;i<76*strength;i++){
    const angle=i*2.4,speed=r*(1+noise(i)*2.4),p=1-(1-u)**4
    const x=Math.cos(angle)*speed*p,y=Math.sin(angle)*speed*p*.64+r*(1.75*u*u-1.1*p)
    halo(c,x,y,2+noise(i+32)*4,i%3?'#ff6316':'#ffde78',(1-u*u)*(.7+.3*Math.sin(i+t*56)))
  }
}
