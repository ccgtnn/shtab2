import {ArenaSummon} from './arenaSummon.ts'
import type {Strike} from './magic.ts'
import type {FireKind} from './firePath.ts'
import type {Impact} from './presets.ts'
import type {Material} from './material.ts'
import {rowTransition} from './handLayout.ts'
import type {Layout} from '../scene/layout.ts'
import {HandMotion} from './hand.ts'
import type { Arena,Hit } from './arena.ts'
import {lifetime,type Echo} from './thunder.ts'
import {Frost} from './frost.ts'
import {Ice} from './ice.ts'
import {Fire} from './fire.ts'
import {Magic,sky} from './magic.ts'
import {Chains} from './chains.ts'
import { Formation } from './reflow.ts'
import {prepare,keepOutside,type Route,type RouteOptions,type Snapshot} from './route.ts'
import { motion } from './motion.ts'
import { clamp,resolveKind,accentAt,type Death,type DeathSettings } from './death.ts'
import { rim,type Circle } from '../scene/aim.ts'

export function retainAim<T extends {id:number}>(aim:T|undefined,shown:number[]){
  return aim && shown[aim.id]===0?undefined:aim
}
const tintDuration=150

export class Timeline{
  readonly hand=new HandMotion()
  readonly summon:ArenaSummon
  readonly frost=new Frost()
  readonly ice=new Ice()
  readonly fire=new Fire()
  readonly magic=new Magic()
  readonly chains:Chains
  private arena:Arena
  private settings:DeathSettings
  private field:Formation
  private seed=52
  private fatigue:number[]=[]
  private bounds={width:0,height:0}
  private routes=new WeakMap<Hit,Route>()
  private anchors=new WeakMap<Hit,{a:Circle,b:Circle}>()
  echoes:Echo[]=[]
  deaths:Death[]=[]
  constructor(arena:Arena,settings:DeathSettings,targetSeed=0){
    this.arena=arena
    this.settings=settings
    this.field=new Formation(arena)
    this.summon=new ArenaSummon(arena,this.field,this.hand)
    this.chains=new Chains(arena,this.field,targetSeed)
  }
  get visualSeed(){return this.seed}
  get points(){return this.field.points}
  canCast(kind:Strike|FireKind,to:number){
    return kind==='fireball'||kind==='meteor'
      ?this.fire.canStart(this.arena,to,kind)
      :this.magic.canStart(this.arena,kind,to)
  }
  startSpell(kind:Strike|FireKind,to:number,power:number,params:Impact,material?:Material){
    return kind==='fireball'||kind==='meteor'
      ?this.fire.start(this.arena,this.points,kind,to,power,params,material)
      :this.magic.start(this.arena,this.points,kind,to,power,params,material)
  }
  targetAt(pos:{x:number,y:number}){
    return this.points.findIndex((slot,i)=>{
      if(!this.arena.shown[i]||this.arena.busy(i))return false
      const {x,y,r}=rim(slot)
      return Math.hypot(pos.x-x,pos.y-y)<=r
    })
  }
  tint(id:number){
    const t=(this.fatigue[id]??0)/tintDuration
    return Math.round(255-64*t*t*(3-2*t))*0x010101
  }
  private updateFatigue(dt:number){
    for(let id=0;id<this.arena.shown.length;id++){
      if(!this.arena.friendly(id))continue
      const current=this.fatigue[id]??0
      if(!this.arena.spent.has(id)){
        this.fatigue[id]=Math.max(0,current-dt)
        continue
      }
      // If release falls inside this frame, darken only for the remaining time.
      const attack=this.arena.tracks.find(hit=>!hit.pulse&&hit.from===id&&hit.elapsed<hit.times.release)
      const returning=attack?Math.min(dt,attack.times.release-attack.elapsed):0
      this.fatigue[id]=Math.min(tintDuration,Math.max(0,current-returning)+(dt-returning))
    }
  }
  get active(){
    return !!this.frost.cast||!!this.ice.shot||this.summon.active||this.hand.active||this.field.moving||this.chains.active||
      !!(this.fire.shots.length||this.magic.pending.length||this.echoes.length||this.arena.tracks.length||this.deaths.length)||
      this.fatigue.some((v,i)=>v!==(this.arena.spent.has(i)?tintDuration:0))
  }
  reset(w:number,h:number,seed=52,portrait=w<h){
    this.summon.reset()
    this.fatigue=[]
    this.frost.reset()
    this.ice.shot=undefined
    this.fire.clear()
    this.magic.clear()
    this.chains.clear()
    this.seed=seed
    this.echoes=[]
    this.deaths=[]
    this.routes=new WeakMap()
    this.anchors=new WeakMap()
    this.resize(w,h,portrait)
  }
  get height(){return this.field.height}
  setFieldHeight(h:number,portrait?:boolean){this.field.setHeight(h,rowTransition,portrait)}
  setLayout(layout:Layout){
    this.field.setLayout(layout)
    this.summon.sync()
    this.bounds.height=this.height
  }
  badgeScale(hero:boolean){return (hero?this.field.health:this.field.stats)/100}
  resize(w:number,h:number,portrait=w<h,layout?:Layout){
    this.bounds={width:w,height:h}
    this.summon.cancel()
    this.field.reset(w,h,portrait,layout)
    this.summon.sync()
    this.fire.resize(this.arena,this.points,this.bounds)
  }
  launch(hit:Hit,options:RouteOptions,snapshot?:Snapshot){
    this.routes.set(hit,prepare(rim(this.points[hit.from]),rim(this.points[hit.to]),options,snapshot,this.bounds,hit.params.lift))
  }
  source(id:number):Circle{
    const slot=rim(this.points[id])
    const moving=this.arena.tracks.find(h=>h.elapsed<h.times.release && (h.from===id||h.to===id))
    // Incoming channels have no recoil yet. Do not follow a cycle of crossed sources.
    if(!moving||!this.arena.shown[id]||(moving.to===id&&moving.elapsed<moving.times.contact))return slot
    const {m}=this.sample(moving)
    const pose=moving.from===id?m.attacker:m.target
    return {x:pose.x,y:pose.y,r:slot.r}
  }
  sample(hit:Hit):{a:Circle,b:Circle,m:ReturnType<typeof motion>}{
    const storm=hit.pulse?.storm
    const slot=rim(this.points[hit.to])
    const home=storm?.spell==='tempest'||storm?.spell==='judgment'?sky(slot,storm.spell,hit.pulse!.index):
      storm&&!this.anchors.has(hit)?this.source(storm.source):hit.pulse?.origin??rim(this.points[hit.from])
    const {a,b}=this.anchors.get(hit)??{a:home,b:slot}
    const m=motion(a,b,hit,this.routes.get(hit))
    // The upper hero has almost no space above the rim. Let the vertical core enter the portrait.
    if(storm?.spell==='judgment'&&hit.to===this.arena.enemyHero)m.point={x:b.x,y:b.y}
    // Freeze the impact point, blend only the return path toward the live home.
    const t=clamp((hit.elapsed-hit.times.bounce)/hit.params.recovery)
    const u=t*t*(3-2*t)
    m.attacker.x+=(home.x-a.x)*u
    m.attacker.y+=(home.y-a.y)*u
    m.attacker.scale*=1+(home.r/a.r-1)*u
    m.target.x+=slot.x-b.x
    m.target.y+=slot.y-b.y
    if(m.flight && m.age>=0 && hit.elapsed<hit.times.release){
      // During hitstop follow the moving rim. Release that constraint on rebound.
      m.attacker.x+=(slot.x-b.x-m.nx*(slot.r-b.r))*(1-u)
      m.attacker.y+=(slot.y-b.y-m.ny*(slot.r-b.r))*(1-u)
      keepOutside(m.attacker,m.target,a.r*m.attacker.scale+slot.r)
    }
    return {a,b,m}
  }
  advance(dt:number,onDash?:(h:Hit)=>void,onDeathSound?:(d:Death,accent:boolean)=>void,onContact?:(h:Hit)=>void){
    const contacts:Hit[]=[]
    if(this.arena.paused||!this.active)return contacts
    this.frost.advance(dt,this.arena)
    this.ice.advance(dt,this.arena)
    this.hand.advance(dt)
    for(const s of this.fire.shots)s.fresh=false
    for(const echo of this.echoes)echo.fresh=false
    // Split at contacts so coalesced frames sample the same interrupted layout.
    while(dt>0){
      let step=this.chains.active?this.chains.boundary(dt):dt
      step=this.fire.boundary(step,this.arena)
      step=this.magic.boundary(step,this.arena)
      for(const h of this.arena.tracks){
        const until=h.times.contact-h.elapsed
        if(until>0)step=Math.min(step,until)
      }
      if(this.echoes.length){
        for(const echo of this.echoes){
          if(echo.spell==='judgment')for(const at of [75,150]){
            if(echo.age<at&&echo.age+step>=at)this.magic.onCue?.('crack')
          }
          echo.age+=step
        }
        this.echoes=this.echoes.filter(e=>e.age<lifetime(e.index,e.spell))
      }
      this.field.advance(step)
      this.summon.advance(step)
      this.bounds.height=this.height
      this.updateFatigue(step)
      for(const d of this.deaths){
        const before=d.age
        d.age+=step
        if(before<0 && d.age>=0)onDeathSound?.(d,false)
        const accent=(accentAt[d.kind]??Infinity)*d.duration
        if(before<accent && d.age>=accent)onDeathSound?.(d,true)
      }
      if(this.deaths.length)this.deaths=this.deaths.filter(d=>d.age<d.duration)
      const hits=this.arena.advance(step,onDash)
      if(this.chains.active)this.chains.advance(step)
      this.magic.advance(step,this.arena,this.points)
      this.fire.advance(step,this.arena,this.points,this.bounds)
      dt-=step
      if(!hits.length)continue
      const sides=new Set<0|1>()
      for(const hit of hits){
        contacts.push(hit)
        onContact?.(hit)
        const {from,to}=hit
        const {a,b,m}=this.sample(hit)
        this.anchors.set(hit,{a,b})
        const p=hit.pulse
        if(p?.storm){
          if(!p.storm.spell)for(const echo of this.echoes)if(!echo.spell)echo.fresh=false
          this.echoes.push({a,b,end:m.point,index:p.index,power:p.storm.power,seed:this.seed,
            spell:p.storm.spell,count:p.storm.count,neighbors:p.neighbors,age:0,fresh:true,...this.bounds})
        }
        for(const id of [from,to]){
          if(id<0 || this.arena.hero(id) || this.arena.shown[id]>0)continue
          const pose=id===from?m.attacker:m.target
          const kind=resolveKind(this.settings.kind,this.seed,id)
          const d={...this.settings,kind,seed:this.seed,id,x:pose.x,y:pose.y,angle:pose.angle,
            r:id===from?a.r:b.r,age:-hit.params.stop,
            impact:id===to?{material:hit.material,params:hit.params,dx:m.dx,dy:m.dy}:undefined}
          this.deaths.push(d)
          if(!hit.params.stop)onDeathSound?.(d,false)
          sides.add(id===from?0:1)
        }
      }
      if(sides.has(0))this.summon.sync()
      for(const side of sides)this.field.move(side,this.settings.reflow,this.settings.inertia)
    }
    return contacts
  }
}
