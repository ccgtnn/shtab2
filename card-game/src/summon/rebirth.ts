import {mix} from '../animation/summon'
import {rebirthFire} from '../scene/rebirthFire'
import {face} from './effects'
import {fade,light,noise,type Stage} from './stage'

export function rebirth({c,a,t,art,fx,strength}:Stage){
  const {x,y,r}=a.unit.pose,f=a.from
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
    if(!a.unit.card.profile?.cardExit)c.drawImage(a.intro?art.gold:art.full,-w/2,-h/2,w,h)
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
  rebirthFire(c,fx,r,t,strength,rise=>{
    c.save()
    c.globalAlpha=rise
    c.translate(0,r*(1-rise))
    face(c,art.image,r*(.3+.6*rise),'#ffb04e')
    c.restore()
  })
}
