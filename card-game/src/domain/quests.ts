import {events} from './effects/events.ts'

import {markerCapacity,miniLimit} from './markerLimits.ts'
export const questEvents={...events,summon:'Призыв существа',attack:'Атака',power:'Применение силы героя'}
export type QuestGoal={kind:'quest'|'mini',event:keyof typeof questEvents,required:number,oneTurn:boolean}
export type Objective=Readonly<QuestGoal & {progress:number}>
const empty:readonly Objective[]=[]

// An immutable list doubles as the portrait cache key. No history scan on redraw.
export class Quests{
  private owners=new Map<number,readonly Objective[]>()
  private complete?:(owner:number,item:Objective)=>void
  constructor(complete?:Quests['complete']){this.complete=complete}
  list(owner:number){return this.owners.get(owner)??empty}
  clear(){this.owners.clear()}
  add(owner:number,goal:QuestGoal){
    const {kind,event,required,oneTurn}=goal
    if((kind!=='quest'&&kind!=='mini')||typeof event!=='string'||!Object.hasOwn(questEvents,event)||
      !Number.isInteger(required)||required<1||required>30||typeof oneTurn!=='boolean')return false
    const list=this.list(owner)
    if(list.filter(x=>x.kind===kind).length>=(kind==='quest'?1:miniLimit))return false
    const item={kind,event,required,oneTurn,progress:0}
    this.owners.set(owner,kind==='quest'?[item,...list]:[...list,item])
    return true
  }
  remove(owner:number,index:number){
    this.owners.set(owner,this.list(owner).filter((_,i)=>i!==index))
  }
  emit(owner:number,event:keyof typeof questEvents){
    const list=this.list(owner)
    const advance=(x:Objective)=>x.event===event&&x.progress<x.required
    if(!list.some(advance))return
    const next=list.map(x=>advance(x)?{...x,progress:x.progress+1}:x)
    this.owners.set(owner,next)
    next.forEach((x,i)=>{if(x!==list[i]&&x.progress===x.required)this.complete?.(owner,x)})
  }
  nextTurn(){
    const reset=(x:Objective)=>x.oneTurn&&x.progress>0&&x.progress<x.required
    for(const [owner,list] of this.owners)if(list.some(reset))
      this.owners.set(owner,list.map(x=>reset(x)?{...x,progress:0}:x))
  }
}

// Never displace actual secrets with a test objective.
export function visibleQuests(list:readonly Objective[],secrets:number){
  const visible=list.slice(0,Math.max(0,markerCapacity-secrets))
  const main=visible.find(x=>x.kind==='quest')
  const miniProgress=visible.filter(x=>x.kind==='mini')
  return {quest:!!main,progress:main?.progress??0,required:main?.required??1,mini:miniProgress.length,miniProgress}
}
