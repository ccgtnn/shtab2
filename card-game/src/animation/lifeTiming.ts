// Normalised seconds. The bright head arrives first, then the tail contracts.
export const lifeTiming={head:.56,arrival:.66,end:1.42}
export function lifeDelay(speed:number){
  return lifeTiming.arrival*1000*100/speed
}

// The action controls contact. Speed shapes travel without moving the impact cue.
export function lifeActionTime(elapsed:number,ms:number,speed:number){
  const {arrival,end}=lifeTiming
  if(elapsed>=ms)return arrival+(end-arrival)*Math.min(1,(elapsed-ms)/400)
  const u=Math.max(0,elapsed/ms)
  return arrival*(u*speed)/(u*speed+(1-u)*100)
}
