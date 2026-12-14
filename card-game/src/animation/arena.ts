// Synthetic training fixture only. Match rules will come from the engine adapter.
import { presets, timing, type Impact } from './presets.ts'
export type Hit = {from:number,to:number,elapsed:number,params:Impact,times:ReturnType<typeof timing>}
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
  reset(count=this.count){
    this.paused=false
    this.tracks=[]
    this.spent.clear()
    this.count=count
    this.hp=Array.from({length:count*2},(_,i)=>i<count?4:i===count?2:5)
    this.shown=this.hp.slice()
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
  attack(from:number,to:number,params:Impact=presets.medium){
    if(this.paused||from>=this.count||to<this.count||!this.ready(from)||!this.ready(to))return false
    this.spent.add(from)
    this.hp[from]--
    this.hp[to]=Math.max(0,this.hp[to]-2)
    this.tracks.push({from,to,elapsed:0,params:{...params},times:timing(params)})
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
