import {tokenCard} from './creation.ts'
import type {Creature,RattleAction,SimpleRattle} from '../cards.ts'
import {applyRules,type Rules} from '../abilityBuilder.ts'
import type {Recipe,Step} from './model.ts'

function deathAction(s:Step):SimpleRattle{
  if('action' in s){
    if(s.action==='create'&&s.target==='free')return 'deck' in s?{kind:'deckSummon',count:s.amount}:'grave' in s?{kind:'resurrect',step:s}:{kind:'summon',card:tokenCard(s.token),count:s.amount,step:s}
    if(s.action==='control'&&s.target==='randomEnemyUnit')return {kind:'control',step:s}
    if(s.action==='copyCards')return {kind:'copyCards',step:s}
    if(s.action==='returnSelf')return {kind:'returnSelf'}
    if(s.action==='draw')return {kind:'draw',step:s}
    if(s.action==='damage'&&s.target==='randomEnemy')return {kind:'random',damage:s.amount}
    if(s.target==='ownHero'&&typeof s.amount==='number')
      return {kind:'hero',step:{action:s.action,target:s.target,amount:s.amount}}
  }
  throw Error('Недопустимое действие хрипа')
}

export function applyCreatureRecipe(card:Creature,recipe:Recipe){
  const rules:Rules={...recipe.passive}
  for(const key of recipe.keywords)rules[key]=true
  const last=recipe.effects.filter(e=>e.when==='enter').at(-1)?.steps.at(-1)
  if(last&&'action' in last&&last.action==='heal'&&last.target==='chosenCharacter'&&typeof last.amount==='number'){
    rules.cry='heal'
    rules.cryValue=last.amount
  }
  applyRules(card,rules)
  if(recipe.auras?.length)card.abilities={...card.abilities,auras:recipe.auras}
  const rattle=compileRattle(recipe)
  if(rattle)card.abilities={...card.abilities,rattle}
}

export function compileRattle(recipe:Recipe):import('../cards.ts').Rattle|undefined{
  const actions=recipe.effects.filter(e=>e.when==='death').flatMap<RattleAction>(e=>{
    const actions=e.steps.map(step=>{
      const action=deathAction(step)
      return step.fx&&typeof action==='object'?{...action,fx:step.fx}:action
    })
    return e.requires?[{kind:'conditional',test:e.requires,actions}]:actions
  })
  if(actions.length)return actions.length===1?actions[0]:{kind:'sequence',actions}
}
