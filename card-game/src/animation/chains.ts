import type {Arena,Hit,Pulse} from './arena.ts'
import type {Impact} from './presets.ts'
import type {Material} from './material.ts'
import {rim,type Circle} from '../scene/aim.ts'

import {ChainSeeds} from './chainTargets.ts'
import {introMs} from './thunder.ts'

export type Scenario='wave'|'lightning'|'explosion'|'domino'|'parallel'|'multi'
export function wounded(mode:Scenario){
  if(mode==='domino')return [7,8,9,10,11,12,13]
  if(mode==='wave')return [7,10,13]
  if(mode==='explosion')return [10]
  return []
}

type Run={damage:number,id:number,mode:Scenario,interval:number,params:Impact,material?:Material,power?:number,path?:number[]}
type Job={run:Run,to:number,index:number,wait:number,origin?:Circle}
type Link={job:Job,hit:Hit,phase:'contact'|'death'|'end'}
type Board={points:Circle[]}

// Queue insertion order breaks ties. Waiting jobs own neither sprites nor locks.
export class Chains{
  private arena:Arena
  private board:Board
  private pending:Job[]=[]
  private links:Link[]=[]
  private serial=0
  private seeds:ChainSeeds
  constructor(arena:Arena,board:Board,initialSeed=0){
    this.seeds=new ChainSeeds(initialSeed)
    this.arena=arena
    this.board=board
  }
  get active(){return this.pending.length>0||this.links.length>0}
  get ids(){
    return [...new Set([...this.pending.map(j=>j.run.id),...this.links.map(l=>l.job.run.id)])]
  }
  get count(){return this.ids.length}
  clear(){
    this.arena.tracks=this.arena.tracks.filter(h=>!h.pulse)
    this.serial=0
    this.pending=[]
    this.links=[]
  }
  get charge(){
    const first=this.pending.find(j=>j.run.power!==undefined && !j.index && j.wait>0)
    if(first)return {power:first.run.power!,elapsed:introMs-first.wait,source:first.run.path?this.arena.ownHero:0}
  }
  start(mode:Scenario,interval:number,params:Impact,material?:Material,stormPower?:number,first?:number,replay?:number,damage=mode==='multi'?1:2){
    const power=mode==='lightning'?stormPower:undefined
    let selection:ReturnType<ChainSeeds['choose']>|undefined
    if(mode==='lightning'&&first!==undefined){
      const row=this.arena.row(1)
      if(this.arena.shown[this.arena.enemyHero])row.push(this.arena.enemyHero)
      if(!row.includes(first))return
      selection=this.seeds.choose(first,row,replay)
    }
    const path=selection?.path
    const group=(targets:number[])=>{
      const run={damage,id:++this.serial,mode,interval,params:{...params},material,power,path}
      for(const to of targets)this.pending.push({run,to,index:0,wait:power===undefined?0:introMs})
    }
    if(mode==='wave')group(this.arena.row(1))
    else if(mode==='parallel'){group([7]);group([13])}
    else group([mode==='lightning'?path?.[0]??7:10])
    this.dispatch()
    return selection?.seed
  }
  // The timeline also splits at ordinary attack contacts and releases.
  boundary(dt:number){
    for(const job of this.pending)if(job.wait>0)dt=Math.min(dt,job.wait)
    for(const {phase,hit} of this.links){
      const at=phase==='death'?hit.times.bounce:hit.times[phase]
      if(at>hit.elapsed)dt=Math.min(dt,at-hit.elapsed)
    }
    if(this.pending.length)for(const h of this.arena.tracks){
      const left=h.times.release-h.elapsed
      if(left>0)dt=Math.min(dt,left)
    }
    return dt
  }
  advance(dt:number){
    for(const job of this.pending)job.wait=Math.max(0,job.wait-dt)
    const keep:Link[]=[]
    for(const link of this.links){
      const {job,hit,phase}=link
      if(phase==='end'&&!this.arena.shown[hit.to])continue
      if(hit.elapsed<(phase==='death'?hit.times.bounce:hit.times[phase])){
        keep.push(link)
        continue
      }
      const {run,to,index}=job
      const origin=rim(this.board.points[to])
      const queue=(target:number,source?:Circle)=>{
        this.pending.push({run,to:target,index:index+1,origin:source,wait:run.interval})
      }
      if(phase==='death'){
        if(!this.arena.shown[to])for(const id of hit.pulse!.neighbors)queue(id,origin)
      }else if(run.mode==='multi'){
        if(index<4 && this.arena.shown[to])queue(to)
      }else if(run.mode==='lightning'&&index<4){
        const next=run.path?run.path[index+1]:to+1
        if(next!==undefined)queue(next,origin)
      }else if(run.mode==='parallel'&&index<2)queue(to+(to<10?1:-1),origin)
    }
    this.links=keep
    this.dispatch()
  }
  private dispatch(){
    const wait:Job[]=[]
    for(const job of this.pending){
      const {run,index}=job
      // Only the player-selected first target cancels the whole chain on death.
      // Keep busy candidates queued. Remove dead IDs before assigning the next source.
      if(run.path&&index>0){
        while(run.path.length>index&&!this.arena.shown[run.path[index]])run.path.splice(index,1)
        if(index>=run.path.length)continue
        job.to=run.path[index]
      }
      const to=job.to
      if(!this.arena.shown[to]||this.arena.closed)continue
      if(job.wait>0||this.arena.busy(to)){wait.push(job);continue}
      const {mode}=run
      const target=rim(this.board.points[to])
      // A surviving lightning source may have changed slots during the delay.
      const start=run.path?this.arena.ownHero:to-7
      const source=run.path?.[index-1]??(mode==='parallel'&&to>10?to+1:to-1)
      const follow=index>0&&(mode==='parallel'||mode==='lightning')&&this.arena.shown[source]>0
      const origin=follow?rim(this.board.points[source]):job.origin??rim(this.board.points[start])
      const kind:Pulse['kind']=mode==='multi'?'strike':mode==='wave'?'wave':
        mode==='lightning'||mode==='parallel'?'bolt':index?'blast':'strike'
      const pulse:Pulse={chain:run.id,index,kind,origin,damage:run.damage,neighbors:[]}
      if(run.power!==undefined)pulse.storm={power:run.power,source:index?source:start}
      if(kind==='strike'){
        pulse.origin={x:target.x+(index%2?1:-1)*target.r*1.5,y:target.y+target.r*2.1,r:target.r}
      }
      const hit=this.arena.pulse(to,pulse,run.params,run.material)
      if(!hit)continue
      const phase=mode==='multi'?'end':
        mode==='domino'||(mode==='explosion'&&!index)?'death':'contact'
      this.links.push({job,hit,phase})
    }
    this.pending=wait
  }
}
