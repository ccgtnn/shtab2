import {Hand,type Card} from '../domain/cards.ts'
import {heroes,positions} from '../scene/layout.ts'
import {handArea,type Box} from './handLayout.ts'
import type {Timeline} from './timeline.ts'
import type {Circle,Point} from '../scene/aim.ts'

export const variants=['A','B','C','D','E','F','M','G'] as const
export type Variant=typeof variants[number]
export const impact={A:.72,B:.62,C:.78,D:.56,E:.71,F:.64,M:.69,G:.64}
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export function smooth(t:number){
  const u=Math.min(1,Math.max(0,t))
  return u*u*(3-2*u)
}
export function row(w:number,h:number,n:number,phone:boolean){
  // Centre the single friendly row in the free space above the hero.
  return positions(w,h,n,0,phone).map(p=>({...p,y:p.y-h*.27}))
}
export function insertion(points:Circle[],p:Point){
  if(!points.length)return -1
  const {r}=points[0]
  const middle=(Math.min(...points.map(s=>s.y))+Math.max(...points.map(s=>s.y)))/2
  if(Math.abs(p.y-middle)>Math.max(44,r*2.3)||
     p.x<points[0].x-r*1.65||p.x>points.at(-1)!.x+r*1.65)return -1
  return nearestSlot(points,p.x)
}

// Use horizontal order even when seven units stagger vertically on phones.
export function nearestSlot(points:Circle[],x:number){
  return points.length?points.reduce((best,s,i)=>Math.abs(x-s.x)<Math.abs(x-points[best].x)?i:best,0):-1
}

type Unit={card:Card,pose:Circle}
export type Carry=Box & {id:number,card:Card,angle:number}
export type Arrival={unit:Unit,from:Carry,elapsed:number,duration:number,variant:Variant,intro:number}
type Timing=Pick<Arrival,'duration'|'variant'>
export const contactTime=(a:Timing)=>impact[a.variant]*travel(a)
const travel=(a:Timing)=>a.duration-(a.variant==='D'?50:0)
export function progress(a:Arrival){
  const ms=travel(a),at=ms*impact[a.variant]
  const freeze=Math.min(a.duration-ms,Math.max(0,a.elapsed-at))
  return Math.max(0,(a.elapsed-freeze)/ms)
}
export abstract class CardCarry {
  area=handArea(1,1,false,5)
  protected pointer?:Point
  protected returning?:Carry
  drag?:Carry
  abstract get motion():Timeline['hand']
  get floating(){return this.drag??this.returning}
  private get cardWidth(){return Math.min(150,this.area.width*1.48,this.area.field*.36)}
  protected anchor(p:Point,touch:boolean){
    const width=this.cardWidth
    return {x:Math.max(width/2,Math.min(this.area.w-width/2,p.x)),
      y:Math.max(width*.76,p.y-(touch?width*.78+12:0))}
  }
  protected advanceCarry(dt:number){
    const f=this.floating
    if(f){
      const home=this.motion.views.get(f.id)?.to
      const dest=this.drag?this.pointer:home
      if(!home)this.returning=undefined
      if(dest&&home){
        const t=1-Math.exp(-dt/(this.drag?36:56))
        const w=this.drag?this.cardWidth:home.width
        f.angle=mix(f.angle,Math.max(-.23,Math.min(.23,(dest.x-f.x)*.004)),1-Math.exp(-dt/65))
        f.x=mix(f.x,dest.x,t)
        f.y=mix(f.y,dest.y,t)
        const lift=this.drag?.card.profile?.motion?.liftMs
        f.width=mix(f.width,w,lift?1-Math.exp(-dt*4/lift):t)
        f.height=mix(f.height,this.drag?w*1.52:home.height,lift?1-Math.exp(-dt*4/lift):t)
        if(this.returning&&Math.hypot(home.x-f.x,home.y-f.y)<1)this.returning=undefined
      }
    }
  }
}

export function arrival(unit:Unit,from:Carry,variant:Variant,duration=620,intro=0):Arrival{
  return {unit,from,elapsed:-intro,duration,variant,intro}
}

export class SummonTable extends CardCarry {
  readonly hand=new Hand()
  readonly units:Unit[]=[]
  hero:Circle={x:0,y:0,r:0}
  private normal:Circle[]=[]
  private expanded:Circle[]=[]
  private next=0
  private last?:Unit
  private time:Timeline
  private deck:Card[]
  arrival?:Arrival
  slot=-1
  variant:Variant='A'
  duration=620
  legendary=false
  intro=380
  auto=false
  private wait=0
  variantFor?:(card:Card)=>Variant|undefined
  onVoice?:(card:Card)=>void
  onSound?:(event:'lift'|'shift'|'cancel'|Variant|'impact'|'intro'|'strike'|'ignite')=>void
  constructor(time:Timeline,deck:Card[]){
    super()
    this.time=time
    this.deck=deck
  }
  get motion(){return this.time.hand}
  get gap(){return this.expanded[this.slot]}
  get replayable(){return !!this.last&&!this.drag&&!this.arrival}
  private arrange(){
    const {w,field,columns}=this.area
    this.normal=row(w,field,this.units.length,columns===5)
    this.expanded=this.units.length<7?row(w,field,this.units.length+1,columns===5):[]
    this.hero=heroes(w,field)[1]
  }
  resize(w:number,h:number,phone:boolean){
    this.cancel()
    this.area=handArea(w,h,phone,5)
    this.arrange()
    this.units.forEach((unit,i)=>unit.pose={...this.normal[i]})
    this.time.resize(w,this.area.field,phone)
    this.motion.sync(this.hand.cards,this.area)
  }
  reset(count:number){
    this.drag=this.returning=this.arrival=this.last=undefined
    this.slot=-1
    this.units.length=0
    for(let i=0;i<Math.min(7,count);i++){
      this.units.push({card:this.deck[i%this.deck.length],pose:{x:0,y:0,r:0}})
    }
    for(const item of this.hand.cards)this.hand.remove(item.id)
    this.next=0
    this.refill()
    this.resize(this.area.w,this.area.h,this.area.columns===5)
  }
  private refill(){
    while(this.hand.cards.length<5)this.hand.add(this.deck[this.next++%this.deck.length])
    this.motion.sync(this.hand.cards,this.area)
  }
  begin(id:number,p:Point,touch:boolean){
    const item=this.hand.cards.find(c=>c.id===id)
    const view=this.motion.views.get(id)
    if(!item||item.card.kind!=='creature'||!view||this.units.length>=7||this.drag||this.arrival)return false
    this.returning=undefined
    this.drag={...view.pose,id,card:item.card,angle:0}
    this.pointer=this.anchor(p,touch)
    this.onSound?.('lift')
    return true
  }
  move(p:Point,touch:boolean){
    if(!this.drag)return
    this.pointer=this.anchor(p,touch)
    const slot=p.y>=this.area.field||p.x<0||p.x>this.area.w||p.y<0?-1:insertion(this.expanded,p)
    if(slot>=0&&slot!==this.slot)this.onSound?.('shift')
    this.slot=slot
  }
  cancel(){
    if(!this.drag)return
    this.returning=this.drag
    this.drag=undefined
    this.slot=-1
    this.onSound?.('cancel')
  }
  drop(){
    const from=this.drag,point=this.gap
    if(!from||!point){this.cancel();return false}
    const unit={card:from.card,pose:{...point}}
    this.units.splice(this.slot,0,unit)
    this.hand.remove(from.id)
    this.motion.consume(from.id)
    this.refill()
    this.slot=-1
    this.drag=undefined
    this.arrange()
    this.start(unit,from)
    return true
  }
  replay(){
    if(!this.replayable||!this.last)return
    const {x,y,r}=this.last.pose
    this.start(this.last,{id:-1,card:this.last.card,x,y:y-r*1.6,width:r*2,height:r*3,angle:0})
  }
  private start(unit:Unit,from:Carry){
    this.last=unit
    const variant=this.variantFor?.(unit.card)??this.variant
    const intro=this.legendary?Math.max(300,Math.min(450,this.intro)):0
    const duration=intro?Math.max(1200-intro,Math.min(1800-intro,this.duration)):this.duration
    this.arrival=arrival(unit,from,variant,duration,intro)
    this.wait=0
    this.onSound?.(intro?'intro':variant)
  }
  advance(dt:number){
    this.time.advance(dt)
    this.advanceCarry(dt)
    this.units.forEach(({pose},i)=>{
      const dest=this.slot<0?this.normal[i]:this.expanded[i+(i>=this.slot?1:0)]
      for(const key of ['x','y','r'] as const)pose[key]=mix(pose[key],dest[key],1-Math.exp(-dt/58))
    })
    const a=this.arrival
    if(!a){
      if(this.auto&&this.replayable&&!this.returning){
        this.wait+=dt
        if(this.wait>=600)this.replay()
      }else this.wait=0
      return
    }
    const before=a.elapsed
    a.elapsed+=dt
    const crossed=(at:number)=>before<at&&a.elapsed>=at
    if(crossed(0)){
      this.onVoice?.(a.unit.card)
      this.onSound?.(a.variant)
    }
    if(a.variant==='M'&&crossed(.32*a.duration))this.onSound?.('strike')
    if(a.variant==='F'&&crossed(.29*a.duration))this.onSound?.('ignite')
    if(crossed(contactTime(a)))this.onSound?.('impact')
    if(a.elapsed>=a.duration)this.arrival=undefined
  }
}
