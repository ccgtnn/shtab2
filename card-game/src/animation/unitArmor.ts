// Arena time in seconds. An id follows its unit across row changes.
const contact=.13,duration=.4
type Change={before:number,start:number,sounded:boolean}
type Entry={value:number,change?:Change}
export type ShieldMotion={value:number,angle:number,shift:number,scale:number}

export class UnitArmor {
  private units=new Map<number,Entry>()
  private cue=false
  seed(id:number,value:number){
    if(value)this.units.set(id,{value})
  }
  clear(){this.units.clear();this.cue=false}
  takeCue(){
    const play=this.cue
    this.cue=false
    return play
  }
  sample(id:number,value:number,now:number):ShieldMotion|undefined{
    const prior=this.units.get(id)
    if(!value){
      if(prior)this.units.delete(id)
      return
    }
    if(value!==(prior?.value??0)){
      const change=prior?.change
      const before=change&&!change.sounded?change.before:prior?.value??0
      this.units.set(id,{value,change:value>(prior?.value??0)?{before,start:now,sounded:false}:undefined})
    }
    const entry=this.units.get(id)!
    const change=entry.change
    if(!change)return
    const age=now-change.start
    if(!change.sounded&&age>=contact){
      change.sounded=true
      this.cue=true
    }
    if(age>=duration){entry.change=undefined;return}
    const t=Math.max(0,age/duration)
    const wave=Math.sin(t*Math.PI*5)*(1-t)**1.3
    const scale=1+.25*Math.sin(Math.PI*t)
    return {
      value:change.sounded?value:change.before,
      angle:wave*.42,shift:wave*.34,
      scale:scale*(change.before?1:Math.min(1,t*6))
    }
  }
}
