import type {Circle} from '../scene/aim.ts'
import {lifeFlow} from '../scene/creature/lifeFlow.ts'
import type {Healing} from './lifesteal.ts'

// Cosmetic tails survive the end of an attack and never lock the next command.
export function healPaint(style:Parameters<typeof lifeFlow>[5]){
  const events:{power?:boolean,hero:number,amount:number,start:number,from:Circle}[]=[]
  return {
    clear(){events.length=0},
    add(e:Healing,points:Circle[],now:number){
      events.push({...e,start:now,from:{...points[e.contact]}})
    },
    draw(c:CanvasRenderingContext2D,points:Circle[],now:number){
      for(let i=events.length-1;i>=0;i--){
        const e=events[i]
        if(!lifeFlow(c,e.from,points[e.hero],e.amount,now-e.start,style,e.power))events.splice(i,1)
      }
      return events.length>0
    }
  }
}
