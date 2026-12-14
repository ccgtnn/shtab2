// Synthetic training fixture only. Match rules will come from the engine adapter.
export const timing = {contact:260, release:480, end:820}
export type Hit = {from:number,to:number,elapsed:number}
export class Arena {
  count:number
  tracks:Hit[]=[]
  spent=new Set<number>()
  shown:number[]
  private hp:number[]
  constructor(count:number){
    this.count=count
    this.hp=Array.from({length:count*2},(_,i)=>i<count?4:i===count?2:5)
    this.shown=this.hp.slice()
  }
  row(side:0|1){
    return this.shown.flatMap((hp,id)=>hp>0 && Math.floor(id/this.count)===side?[id]:[])
  }
  busy(id:number){
    return this.tracks.some(t=>t.elapsed<timing.release && (t.from===id||t.to===id))
  }
  ready(id:number){
    return this.hp[id]>0 && !this.spent.has(id) && !this.busy(id)
  }
  attack(from:number,to:number){
    if(from>=this.count||to<this.count||!this.ready(from)||!this.ready(to))return false
    this.spent.add(from)
    this.hp[from]--
    this.hp[to]=Math.max(0,this.hp[to]-2)
    this.tracks.push({from,to,elapsed:0})
    return true
  }
  advance(dt:number){
    const contacts:Hit[]=[]
    for(const track of this.tracks){
      const before=track.elapsed
      track.elapsed+=dt
      if(before<timing.contact && track.elapsed>=timing.contact){
        this.shown[track.from]=this.hp[track.from]
        this.shown[track.to]=this.hp[track.to]
        contacts.push(track)
      }
    }
    this.tracks=this.tracks.filter(t=>t.elapsed<timing.end)
    return contacts
  }
}
