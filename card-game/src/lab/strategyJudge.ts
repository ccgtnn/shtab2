import {actions,type Action} from '../ai/simulator.ts'
import {simulate} from '../ai/finish.ts'
import type {Match} from '../arena/match.ts'
import {advance} from './positions.ts'

// Exact for these small deterministic replies. Abort on unsupported effects
// or excess work instead of silently awarding a pass.
export function lethalReply(g:Match){
  let nodes=0
  function visit(game:Match):Action[]|undefined{
    const a=game.arena
    if(a.closed)return a.shown[a.ownHero]>0&&!a.shown[a.enemyHero]?[]:undefined
    for(const move of actions(game)){
      if(++nodes>5000)throw Error('Слишком много вариантов ответа')
      const next=simulate(game,move)
      if(!next||next.uncertain)throw Error('Неопределённый ответ на экзамене')
      const tail=visit(next.game)
      if(tail)return [move,...tail]
    }
  }
  return visit(g)
}

// The caller plays a full turn. Combos get one more turn against a pass.
// The other cases must deny every immediate win with the fixed opposing hand.
export function judge(g:Match,combo:boolean,play:(g:Match)=>void){
  const own=g.arena.ownHero,enemy=g.arena.enemyHero
  play(g)
  if(!g.arena.closed)advance(g,null)
  if(!g.arena.closed&&!combo){
    const reply=lethalReply(g)
    if(reply)for(const move of reply)advance(g,move)
  }
  if(!g.arena.closed&&combo){
    advance(g,null)
    if(!g.arena.closed)play(g)
  }
  const alive=g.arena.shown[own]>0
  return alive&&(!combo||g.arena.shown[enemy]===0)
}
