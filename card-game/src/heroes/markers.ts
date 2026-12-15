import {badges} from '../scene/statLayout.ts'
import {instances} from './cards.ts'
import type {Settings,Faction} from './settings.ts'

export type Marker={id:string,kind:'secret'|'quest'|'mini',faction:Faction,x:number,y:number,r:number}
export const frameRadius=136
const rad=Math.PI/180

export function markers(s:Settings):Marker[]{
  const cards=instances(s)
  const stats=badges(s)
  const sizes={quest:36*s.questSize/100,mini:26*s.miniSize/100,secret:26*s.secretSize/100}
  // Keep opposite slots symmetric. A chord must fit both discs plus a small gap.
  function arrange(scale:number){
    const result:Marker[]=[]
    let degrees=0
    for(let i=0;i<cards.length;i++){
      const {id,kind,faction}=cards[i]
      const r=sizes[kind]*scale
      if(i%2){
        const adjacent=Math.max(result[i-1].r,result[Math.max(0,i-2)].r)
        const pair=Math.max(r,cards[i+1]?sizes[cards[i+1].kind]*scale:0)
        const minimum=2*Math.asin((adjacent+pair+2*scale)/(2*frameRadius))/rad
        degrees+=Math.max(minimum,(s.angle+(i===1&&s.quest?4:0))*scale)
      }
      const angle=(i%2?-1:1)*degrees*rad
      const x=frameRadius*Math.sin(angle),y=-8-frameRadius*Math.cos(angle)
      if(degrees>86 || stats.some(b=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w),
        Math.max(0,Math.abs(y-b.y)-b.h))<=r+4))return
      result.push({id,kind,faction,x,y,r})
    }
    return result
  }
  // Bounded by nine cards, even at the largest requested size and spacing.
  for(let step=40;step>=1;step--){
    const layout=arrange(step/40)
    if(layout)return layout
  }
  return []
}

export function pick(list:Marker[],x:number,y:number,padding=0){
  let nearest:Marker|undefined
  let distance=Infinity
  for(const m of list){
    const d=Math.hypot(x-m.x,y-m.y)
    if(d<=m.r+padding && d<distance){nearest=m;distance=d}
  }
  return nearest?.id
}
