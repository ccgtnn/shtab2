import {playDeath} from '../audio.ts'
import type {Cue} from '../animation/heroMatch.ts'
import type {Settings} from './settings.ts'

// Single dispatch per scene, including simultaneous arrivals and draws.
export function matchSound({effect}:Cue,s:Settings){
  const duration=s[`${effect}Ms`]/(10*s.matchSpeed)
  const kind=s[effect]
  if(effect==='death')playDeath(kind==='A'?'break':kind==='B'?'void':'mist',false,duration)
  if(effect==='entrance')playDeath(kind==='B'?'rift':kind==='C'?'rise':'ice',false,duration)
  if(effect==='victory')playDeath('rise',true,duration)
}
