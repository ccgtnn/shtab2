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
  // Height above the board controls perspective and penumbra, never screen Y.
  const height=1-fall*fall
  const first=Math.min(1,u/.61),second=Math.max(0,(u-.61)/.39)
  const rebound=4*(first*(1-first)+.18*second*(1-second))
  const lift=(.84+mass*.09)*height+(.14-mass*.026)*rebound
  const scale=1/(1-.32*lift)
  const tilt=(.57-.05*mass)*height-.14*rebound*(1-u)
  const spin=.21*height+.035*Math.sin(u*2*Math.PI)*(1-u)
  const shadow=lift+.6*Math.abs(Math.sin(tilt))
  const shake=mass===3?Math.sin(u*5*Math.PI)*(1-u)**2*.095:0
  return {mass,u,scale,tilt,spin,shadow,lift,shake,kick:mass*.088*Math.sin(u*Math.PI)*(1-u)}
}
export type Landing=NonNullable<ReturnType<typeof landingFrame>>

export function recoil(f:Landing,dx:number){
  const gap=Math.abs(dx)
  return f.kick===0?0:Math.sign(dx)*f.kick*(1-smooth((gap-2.2)/1.35))
}
