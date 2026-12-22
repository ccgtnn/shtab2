import type {CardInstance} from '../domain/cards.ts'
import {bladeTime,type Blade} from '../animation/blades.ts'
import {drawBlades} from '../scene/blades.ts'
import type {AbilityEvent,Match} from './match.ts'
import type {Art} from './assets.ts'
import type {Circle} from '../scene/aim.ts'

function select(e:AbilityEvent):Blade|undefined{
  switch(e.card.cardId){
    case 'VB-B2000142':if(e.event==='cast')return 'stab';break
    case 'VB-B2000143':if(e.event==='combo')return 'dance';break
    case 'VB-B2000144':if(e.event==='cast'&&e.returned)return 'shadow';break
    case 'VB-B2000146':if(e.event==='cast')return 'phase';break
    case 'VB-B2000147':if(e.event==='draw')return 'scroll';break
    case 'VB-B2000148':if(e.event==='combo')return 'echo'
  }
}
type Cue={e:AbilityEvent,kind:Blade,origin:Circle,start?:number,waiting:boolean}
export function blades(g:Match,art:Art){
  const shadows=new WeakSet<CardInstance>()
  let active:Cue[]=[]
  g.onAbility=e=>{
    const kind=select(e),p=g.field.points[e.id]
    if(!kind||!p)return
    if(kind==='shadow'&&e.event==='cast'&&e.returned)shadows.add(e.returned)
    active.push({kind,e,origin:{...p},waiting:kind==='stab'||kind==='phase'})
  }
  return {
    amber(item:CardInstance){return shadows.has(item)},
    clear(){active=[]},
    paint(c:CanvasRenderingContext2D,now:number){
      if(!active.length)return false
      active=active.filter(cue=>{
        const {kind,e,origin}=cue
        if(cue.waiting){
          const contact=g.spells.contacts.get(e.id)
          if(!contact)return !!g.casting
          cue.start=now-contact.age/1000
          cue.waiting=false
        }
        cue.start??=now
        const t=bladeTime(kind,(now-cue.start)*1000)
        if(t>=1)return false
        const item=e.event==='cast'?e.returned:undefined
        const slot=item&&g.motion.views.get(item.id)
        if(item&&(!slot||slot.card!==item))return false
        const point=item?origin:g.field.points[e.id]??origin
        const face=kind==='echo'||item?art.thumbnail((item?.card??e.card).art):undefined
        drawBlades(c,kind,t,point,e.count,face,slot?.to)
        return true
      })
      return active.length>0
    }
  }
}
