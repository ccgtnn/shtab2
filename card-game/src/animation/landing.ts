import type {Card} from '../domain/cards.ts'
import {impact,smooth} from './summon.ts'

function weight(card:Card){
  if(card.kind!=='creature'||card.token||card.legend||card.profile?.summon?.visual!==undefined)return
  return card.cost<3?0:card.cost<6?1:card.cost<9?2:3
}

export function landingSound(card:Card){
  return card.profile?.summon?.sound===undefined?weight(card):undefined
}

export function landingFrame(card:Card,t:number){
  const mass=weight(card)
  if(mass===undefined||t<0||t>=1)return
  const u=Math.max(0,(t-impact.A)/(1-impact.A))
  const fall=Math.max(0,Math.min(1,(t-.29)/(impact.A-.29)))
  const drop=fall**(1.4+mass*.46)
  const bounce=Math.sin(Math.PI*u)*(1-u)**2
  const lift=(.74+mass*.25)*(1-drop)+(.38-mass*.068)*bounce
  const shake=mass===3?Math.sin(u*5*Math.PI)*(1-u)**2*.095:0
  return {mass,u,fall,lift,shake,kick:mass*.088*Math.sin(u*Math.PI)*(1-u)}
}
export type Landing=NonNullable<ReturnType<typeof landingFrame>>

export function recoil(f:Landing,dx:number){
  const gap=Math.abs(dx)
  return f.kick===0?0:Math.sign(dx)*f.kick*(1-smooth((gap-2.2)/1.35))
}
