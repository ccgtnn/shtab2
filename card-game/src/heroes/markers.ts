import {badges} from '../scene/statLayout.ts'
import type {Settings} from './settings.ts'

type Marker={kind:'secret'|'quest'|'mini',x:number,y:number,r:number}
export const frameRadius=136

export function markers(s:Settings){
  const kinds:Marker['kind'][]=Array(s.secrets).fill('secret')
  if(s.quest)kinds.unshift('quest')
  if(s.mini)kinds.push('mini')
  // Only right-hand slots can reach the shield. Keep both sides symmetric.
  const pairs=Math.floor((kinds.length-1)/2)
  const first=s.quest?28:24
  const shield=pairs>0 && badges(s).find(b=>b.kind==='armor')
  let scale=1
  if(shield){
    const angle=(first+24*(pairs-1))*Math.PI/180
    while(scale>.5 && -8-frameRadius*Math.cos(angle*scale)+26*scale+4>shield.y-shield.h){
      scale-=.025
    }
  }
  return kinds.map((kind,i)=>{
    const step=Math.ceil(i/2)
    const degrees=i===0?0:(i%2?-1:1)*(first+24*(step-1))
    const angle=degrees*scale*Math.PI/180
    return {kind,x:frameRadius*Math.sin(angle),y:-8-frameRadius*Math.cos(angle),r:(kind==='quest'?36:26)*scale}
  })
}
