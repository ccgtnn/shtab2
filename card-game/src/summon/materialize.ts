import {impact,smooth} from '../animation/summon'
import {morphCard} from './effects'
import type {Stage} from './stage'

export function materialize(s:Omit<Stage,'fx'>){
  const k=impact.A,u=(s.t-k)/(1-k)
  const fall=Math.max(0,Math.min(1,(s.t-.29)/(k-.29)))
  const bounce=u>0?Math.sin(Math.PI*u)*(1-u):0
  morphCard(s,-1.13*(1-smooth(fall))-bounce*.1,2.08,fall)
}
