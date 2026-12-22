import {lifeTiming} from './lifeTiming.ts'

export function lifeFlight(t:number,distance:number,size=1){
  const p=Math.min(1,Math.max(0,t/lifeTiming.arrival))
  const head=p*(.72+.28*p)
  const tail=Math.max(0,head-.53*Math.min(1,(1-p)*5))
  const bend=Math.min(94,distance*.26)
  const opacity=Math.min(1,p*9,(1-p)*12)
  const drops=Array.from({length:7},(_,i)=>{
    const k=1-i/7,u=tail+(head-tail)*k
    const angle=Math.PI*u
    const spread=Math.sin(i*4+head*7)*size*(1-k)*4*opacity
    return {
      x:distance*u,y:Math.sin(angle)*bend+spread,
      rotation:Math.atan2(Math.PI*bend*Math.cos(angle),distance),
      r:size*(i?k*.93:1.12)
    }
  })
  return {head,tail,bend,opacity,drops}
}
