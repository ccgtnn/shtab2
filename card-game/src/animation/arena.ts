// Synthetic training fixture only. Match rules will come from the engine adapter.
import { presets, timing, type Impact } from './presets.ts'
import { creatures, type Material } from './material.ts'
export type Demo='single'|'triple'|'sequence'|'seven'
export type Hit = {material:Material,counter:number,from:number,to:number,elapsed:number,params:Impact,times:ReturnType<typeof timing>}
export class Arena {
  paused=false
  count=0
  tracks:Hit[]=[]
  spent=new Set<number>()
  shown:number[]=[]
  private hp:number[]=[]
  constructor(count:number){
    this.reset(count)
  }
  reset(count=this.count,wounded:number[]=[]){
    this.paused=false
    this.tracks=[]
    this.spent.clear()
    this.count=count
    this.hp=Array.from({length:count*2},(_,i)=>i<count?4:i===count?2:5)
    for(const id of wounded)this.hp[id]=id<count?1:2
    this.hp.push(30,30)
    this.shown=this.hp.slice()
  }
  // Only the fixture and launch offsets vary. Damage and contacts use normal attacks.
  demo(mode:Demo,params:Impact,override?:Material){
    const n=mode==='single'?this.count:7
    const ids=mode==='triple'||mode==='sequence'?[1,3,5]:[Math.floor(n/2)]
    this.reset(n,ids.map(i=>n+i))
    ids.forEach((i,k)=>{
      this.attack(i,n+i,params,override)
      if(mode==='sequence')this.tracks[k].elapsed=-180*k
    })
  }
  row(side:0|1){
    return this.shown.flatMap((hp,id)=>hp>0 && Math.floor(id/this.count)===side?[id]:[])
  }
  busy(id:number){
    return this.tracks.some(t=>t.elapsed<t.times.release && (t.from===id||t.to===id))
  }
  ready(id:number){
    return this.hp[id]>0 && !this.spent.has(id) && !this.busy(id)
  }
  get enemyHero(){return 2*this.count}
  get ownHero(){return this.enemyHero+1}
  get finished(){return this.shown[this.enemyHero]===0 || this.shown[this.ownHero]===0}
  get roundOver(){
    return !this.finished && !this.tracks.length && this.row(0).every(id=>this.spent.has(id))
  }
  nextRound(){
    if(this.roundOver && !this.paused)this.spent.clear()
  }
  get closed(){return !this.hp[this.enemyHero] || !this.hp[this.ownHero]}
  canTarget(id:number){
    return !this.paused && !this.closed &&
      id>=this.count && id<=this.enemyHero && this.ready(id)
  }
  attack(from:number,to:number,params:Impact=presets.medium,override?:Material){
    if(from>=this.count||!this.ready(from)||!this.canTarget(to))return false
    const hero=to===this.enemyHero
    const counter=hero?0:1
    const material=override??(hero?'flesh':creatures[to%creatures.length].material)
    this.spent.add(from)
    this.hp[from]-=counter
    this.hp[to]=Math.max(0,this.hp[to]-2)
    this.tracks.push({material,counter,from,to,elapsed:0,params:{...params},times:timing(params)})
    return true
  }
  advance(dt:number,onDash?:(track:Hit)=>void){
    const contacts:Hit[]=[]
    if(this.paused||dt<=0)return contacts
    for(const track of this.tracks){
      const before=track.elapsed
      track.elapsed+=dt
      const {contact}=track.times
      if(before<track.params.windup && track.elapsed>=track.params.windup && track.elapsed<contact)
        onDash?.(track)
      if(before<contact && track.elapsed>=contact){
        this.shown[track.from]=this.hp[track.from]
        this.shown[track.to]=this.hp[track.to]
        contacts.push(track)
      }
    }
    this.tracks=this.tracks.filter(t=>t.elapsed<t.times.end)
    return contacts
  }
}
