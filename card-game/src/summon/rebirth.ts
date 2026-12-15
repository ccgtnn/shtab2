import {impact,mix} from '../animation/summon'
import {face,halo} from './effects'
import {fade,light,noise,tau,type Stage} from './stage'

export function rebirth({c,a,t,art,fx,strength}:Stage){
  const {x,y,r}=a.unit.pose,f=a.from
  const hit=impact.F,u=(t-hit)/(1-hit)
  const fly=fade(t,0,.24),burn=fade(t,.09,.52)
  if(burn<1){
    const w=mix(f.width,r*2.22,fly),h=w*1.52,line=h*(.5-burn)
    c.save()
    c.translate((f.x-x)*(1-fly),mix(f.y-y,-r*.45,fly))
    c.rotate(f.angle*(1-fly))
    c.save()
    c.beginPath()
    c.moveTo(-w/2,-h/2)
    for(let i=0;i<=36;i++)c.lineTo(w*(i/36-.5),line+w*.047*Math.sin(i*12.71+t*67))
    c.lineTo(w/2,-h/2)
    c.clip()
    c.drawImage(a.intro?art.gold:art.full,-w/2,-h/2,w,h)
    c.restore()
    const hot=fade(t,.04,.14)*(1-fade(t,.44,.52))
    light(c,fx.trail,0,line,w*1.6,w*.72,hot*strength)
    for(let i=0;i<9;i++)light(c,fx.core,w*(i/9-.44),line-w*.08,w*.47,w*(.42+noise(i)*.52),
      hot*strength*.69,Math.sin(t*25+i)*.37)
    c.fillStyle='#a39285'
    for(let i=0;i<60*strength;i++){
      const age=(t*3+noise(i))%1
      c.globalAlpha=hot*(1-age)
      c.fillRect((noise(i+7)-.5)*w+Math.sin(age*4+i)*w*age,line+age*w*.5,2,2+noise(i)*4)
    }
    c.restore()
  }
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
      c.save()
      c.globalAlpha=rise
      c.translate(0,r*(1-rise))
      face(c,art.image,r*(.3+.6*rise),'#ffb04e')
      c.restore()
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
