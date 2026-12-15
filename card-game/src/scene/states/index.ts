import {bleed} from './bleed.ts'
import {freeze} from './freeze.ts'
import {divine} from './divine.ts'
import {barrier} from './barrier.ts'
import {stamp} from './shared.ts'
import {demoPhase,powerKey,stateNames,type Appearance,type Demos} from './model.ts'

const effects={bleed,freeze,divine,barrier}

// No hero or workshop dependencies. Prepare once when the selection changes.
export function stateLayer(s:Appearance,demos:Demos,now:number){
  const items=stateNames.filter(name=>s[powerKey(name)]>0&&
    (s[name]||demoPhase(false,demos[name],now).running)).map(name=>{
    const effect=effects[name]
    return {effect,layer:stamp(effect),enabled:s[name],power:s[powerKey(name)]/100,demo:demos[name]}
  })
  if(!items.length)return
  return (c:CanvasRenderingContext2D,x:number,y:number,r:number,time:number)=>{
    let playing=false
    c.save()
    c.translate(x,y)
    c.scale(r/100,r/100)
    for(const {effect,layer,enabled,power,demo} of items){
      const {running,level,burst}=demoPhase(enabled,demo,time)
      if(!enabled&&!running)continue
      playing=true
      c.save()
      c.globalAlpha*=power
      effect.paint(c,layer,time,level,burst)
      c.restore()
    }
    c.restore()
    return playing
  }
}
