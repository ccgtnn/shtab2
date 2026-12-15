import {impact} from '../animation/summon'
import {morphCard} from './effects'
import type {Stage} from './stage'

export function heavy(s:Stage){
  const k=impact.B,u=(s.t-k)/(1-k)
  const fall=Math.max(0,Math.min(1,(s.t-.29)/(k-.29)))
  const bounce=u>0?Math.sin(Math.PI*u)*(1-u):0
  morphCard(s,-1.98*(1-fall**3)-bounce*.64,2.65,fall)
}
