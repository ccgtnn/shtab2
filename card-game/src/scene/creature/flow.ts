// Seconds on the workshop clock. The visual cycle never advances a round.
export function flowPose(time:number,slot:number,speed:number){
  if(!speed)return {dy:0,tail:0,bead:0,alpha:0}
  const u=(time*speed/600+slot*.381966)%1
  const smooth=(x:number)=>x*x*(3-2*x)
  const fall=u<.81?smooth(u/.81):1-smooth((u-.81)/.19)
  const release=Math.max(0,(u-.78)/.22)
  return {dy:18*fall,tail:fall*(1-release),bead:release*release*32,
    alpha:Math.sin(Math.PI*release)}
}

// Keep the counter readable on small field tokens while preserving the user's size ratio.
export function smallBoost(scale:number){
  return Math.min(1.58,Math.max(1,.27/scale))
}

type Movement={dropMotion:'flow'|'beat'|'drip',dropTravel:number,flowSpeed:number}
export function dropMotion(s:Movement,t:number,slot:number){
  const {flowSpeed:speed,dropMotion:mode}=s
  const amount=s.dropTravel/100
  const pose=flowPose(t,slot,speed)
  const u=speed?(t*speed/200+slot*.381966)%1:0
  if(mode==='beat'){
    const beat=Math.max(0,Math.sin(2*Math.PI*u))**8+.52*Math.max(0,Math.sin(2*Math.PI*(u-.2)))**12
    return {dy:0,tail:0,bead:0,alpha:0,zoom:1+.18*beat*amount}
  }
  if(mode==='drip'){
    return {dy:0,tail:0,bead:amount*(u*u*58-18),alpha:Math.sin(Math.PI*u),zoom:1}
  }
  return {...pose,dy:pose.dy*amount,tail:pose.tail*amount,bead:pose.bead*amount,zoom:1}
}
