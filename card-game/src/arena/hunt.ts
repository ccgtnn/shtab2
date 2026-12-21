import type {Match} from './match.ts'
import type {Step} from '../domain/effects/model.ts'
import {placeCreated} from './creation.ts'
import {launchHits} from './area.ts'
import {dealLoss} from './loss.ts'

export function recruit(g:Match,s:Extract<Step,{action:'recruit'}>,anchor:number){
  for(let i=0;i<s.amount&&g.arena.room(0)>0;i++){
    const card=g.player?.takeRandom(c=>c.kind==='creature'&&c.tribe===s.tribe&&c.cost<=s.maxCost,g.random)
    if(card?.kind!=='creature')break
    const id=placeCreated(g,card,true,anchor)
    if(id===undefined)break
    anchor=id
    g.entrances.set(id,0)
    g.history.step('Призыв из колоды · '+card.name)
    g.rowChanged()
  }
  return anchor
}

export function mark(g:Match,id:number){
  g.states.grant(id,{marked:true})
  g.history.step('Метка · '+g.arena.card(id)?.name)
}

export function resolveHunt(g:Match,s:Extract<Step,{action:'hunt'}>,id:number,to:number,power:number){
  const a=g.arena
  if(s.mode==='mark'){mark(g,to);return}
  if(s.mode==='execute'){
    g.cries.destroy(g,[to])
    if(!a.shown[to]&&power>0)dealLoss(g,a.enemyHero,Math.min(power,s.amount),a.card(id)!.name)
    return
  }
  if(launchHits(g,id,[to],s.amount))return {rows:[a.row(0),a.row(1)],name:'Боевой клич',cost:0}
}
