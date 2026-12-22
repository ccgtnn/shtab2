const duration=950
export function restorationFrame(age:number){
  if(age<0||age>=duration)return
  const t=age/duration,opening=1-(1-Math.min(1,t*3.5))**3
  return {
    t,radius:1.31-.43*opening+.17*t,
    light:Math.min(1,t*5)*(1-t)**1.4,
    label:Math.min(1,t*7,(1-t)*4),
    y:.12-.85*(1-(1-t)**2)
  }
}

export class Restorations extends Map<number,{age:number,amount:number}>{
  add(id:number,amount:number){
    const last=this.get(id)
    this.set(id,{age:0,amount:amount+(last?.age===0?last.amount:0)})
  }
  advance(dt:number){
    for(const [id,e] of this)if((e.age+=dt)>=duration)this.delete(id)
  }
}
