import {isCombined} from '../domain/effects/combined.ts'
import {matches,selectionFilter,selectedStep} from '../domain/effects/filters.ts'
import type {AttackTurn} from './attacks.ts'
import type {CreatureStates} from '../domain/creatureStates.ts'
import type {Arena} from '../animation/arena.ts'
import {anyCharacter,automaticHit} from '../domain/effects/runtime.ts'
import type {Card,CardSpell} from '../domain/cards.ts'

export type Intent='attack'|'harmful'|'beneficial'
export type Target=Intent|'enemyUnit'|'character'|'free'|'row'|'creature'
export function spellTarget(kind:CardSpell,recipe?:Card['recipe']):Exclude<Target,'attack'>{
  if(recipe){
    const s=recipe.effects[0].steps[0]
    if('action' in s&&isCombined(s))return s.target==='free'?'free':'creature'
    if('action' in s&&s.action==='splash')return 'harmful'
    if('action' in s&&(s.action==='mana'||s.action==='secret'||s.action==='armorVolley'))return 'free'
    if('action' in s&&(s.action==='sequence'||s.action==='create')&&s.target==='free')return 'free'
    if('action' in s&&(s.action==='freezeGroup'||s.action==='chooseCard'||s.action==='copyCards'||s.action==='groupStats'))return 'free'
    if('action' in s&&s.action==='destroy'&&s.target!=='chosenUnit')return 'free'
    if(automaticHit(s)||'action' in s&&s.action==='draw')return 'free'
    return anyCharacter(recipe)?'character':'creature'
  }
  if(kind==='meteor')return 'enemyUnit'
  if(kind==='silence')return 'creature'
  return kind==='tempest'?'row':'harmful'
}

export function candidate({arena,states}:Pick<Battle,'arena'|'states'>,id:number){
  const hero=arena.hero(id)
  return {ally:arena.friendly(id)||id===arena.ownHero,hero,hp:arena.shown[id],max:arena.maxHealth(id),
    power:hero?0:arena.power(id),tribe:hero?undefined:arena.card(id)?.tribe,burning:!!states.get(id).burn,frozen:!!states.get(id).freeze}
}

export function eligible(g:Pick<Battle,'arena'|'states'>,id:number,recipe?:Card['recipe']){
  const step=selectedStep(recipe)
  if(step&&'action' in step){
    if(step.action==='reinforce'){
      if(step.mode==='dance')return g.arena.row(0).includes(id)
      if(step.mode==='weaken')return g.arena.row(1).includes(id)
      if(step.mode==='shatter'||step.mode==='revenge')return id===g.arena.enemyHero||g.arena.row(1).includes(id)
    }
    if(step.action==='hunt')return g.arena.row(1).includes(id)&&(step.mode==='mark'||
      !!g.states.get(id).marked&&(step.mode!=='execute'||!g.states.get(id).barrier))
    if(step.action==='prey')return g.arena.row(1).includes(id)
    if(step.action==='skipDraw')return g.arena.row(1).includes(id)
    if(step.action==='sacrificeDraw')return g.arena.friendly(id)&&!g.states.get(id).barrier
    if(step.action==='destroyShuffle')return !g.states.get(id).barrier
  }
  if(step&&'action' in step&&step.action==='markDraw')return g.arena.row(1).includes(id)&&!g.states.get(id).barrier
  if(step&&'action' in step&&step.action==='control'&&step.target==='chosenUnit'){
    const a=g.arena
    if(!a.row(1).includes(id)||g.states.get(id).barrier||!a.room(0))return false
    return step.limit==='any'||(step.limit==='belowHealth'?a.power(id)<a.shown[id]:a.power(id)<=step.limit)
  }
  if(step&&'action' in step&&(step.action==='destroy'||step.action==='destroySpawn')&&g.states.get(id).barrier)return false
  const f=selectionFilter(recipe)
  return !f||matches(f,candidate(g,id))
}

// Only a spell's explicit target is protected. Row effects, bounces and cries use their own rules.
export function protectedFromSpell(g:Pick<Battle,'arena'|'states'>,id:number){
  const state=g.states.get(id)
  return !!state.ward||!!state.enemyWardOwners?.length&&!g.arena.friendly(id)
}
export function spellEligible(g:Pick<Battle,'arena'|'states'>,id:number,recipe?:Card['recipe']){
  return id<0||(!protectedFromSpell(g,id)&&eligible(g,id,recipe))
}

type Battle={arena:Arena,states:CreatureStates,attacks:AttackTurn}
export function accepts({arena,states,attacks}:Battle,kind:Target,id:number,from?:number){
  if(arena.closed||arena.paused)return false
  if(kind==='attack'&&from!==undefined&&id===arena.enemyHero&&attacks.unitsOnly(from,arena.effective(from)))return false
  if(kind==='enemyUnit'&&arena.hero(id))return false
  if(kind==='free')return id===-1
  if(kind==='row')return id===-1&&arena.row(1).length>0
  if(kind==='character'||kind==='creature'){
    if(kind==='character'&&id===from)return false
    if(kind==='creature'&&arena.hero(id))return false
    if(id===arena.ownHero||arena.friendly(id))return arena.shown[id]>0&&!arena.busy(id)
  }
  if(kind==='beneficial')return (arena.friendly(id)||id===arena.ownHero)&&arena.shown[id]>0&&!arena.busy(id)
  return arena.canTarget(id)&&states.allows(id,arena.row(1),kind==='attack')
}
