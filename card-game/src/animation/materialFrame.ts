import type {Box} from './handLayout.ts'
import {drawDuration} from './drawFlights.ts'

// The reveal sweeps from the lower edge to the top, staying in the final slot.
export function materialFrame(to:Box,age:number){
  if(age>=drawDuration)return
  const t=Math.max(0,age/drawDuration)
  const progress=Math.min(1,t/.78)
  const light=Math.sin(Math.PI*t)
  const scale=.88+.12*Math.min(1,t*2)+.045*light
  return {x:to.x,y:to.y,width:to.width*scale,height:to.height*scale,
    alpha:Math.min(1,t*5),reveal:116-144*progress,light}
}
