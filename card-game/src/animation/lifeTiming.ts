// Normalised seconds. The bright head arrives first, then the tail contracts.
export const lifeTiming={head:.56,arrival:.66,end:1.42}
export function lifeDelay(speed:number){
  return lifeTiming.arrival*1000*100/speed
}
