import {directed,targetText} from './filters.ts'
import type {Card} from '../cards.ts'
import type {Recipe,Step,DrawStep} from './model.ts'
import {validRecipe} from './validate.ts'

// Only admit combinations the arena can execute fully. Legacy rules stay separate.
function aimed(step:Step):boolean{
  if('if' in step)return step.then.length===1&&step.else.length===1&&aimed(step.then[0])&&aimed(step.else[0])
  return step.target==='chosenUnit'&&(step.action==='freeze'||step.action==='damage')
}
export const automaticTargets={
  randomEnemy:'случайному противнику',randomEnemyUnit:'случайному вражескому существу',
  enemyUnits:'всем вражеским существам',allOthers:'всем остальным существам'
}
export function automaticHit(s:Step){
  return 'action' in s&&s.action==='damage'&&Object.hasOwn(automaticTargets,s.target)
}
export function drawText(s:DrawStep){
  const n=s.amount
  const noun=(one:string,few:string,many:string)=>n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many
  return 'возьмите '+n+' '+(s.target==='spellDeck'?noun('заклинание','заклинания','заклинаний'):
    noun('карту','карты','карт')+(s.target==='expensiveDeck'?' стоимостью 5 или больше':''))
}
export function supported(card:Card,value:unknown):value is Recipe{
  if(!validRecipe(value)||card.token)return false
  if(card.kind==='spell'){
    if(value.passive||value.keywords.length||value.effects.length!==1||!['spark','bolt','fireball'].includes(card.spell))return false
    const {when,steps}=value.effects[0],s=steps[0]
    return when==='play'&&steps.length===1&&(aimed(s)||automaticHit(s)||('action' in s&&(s.action==='health'||s.action==='draw'||s.action==='damage'&&s.target==='chosenCharacter')))
  }
  if(value.effects.filter(e=>e.when==='death').length>1)return false
  const entries=value.effects.filter(e=>e.when==='enter').flatMap(e=>e.steps)
  return value.effects.every(({when,steps})=>steps.every(s=>{
    if('if' in s)return false
    if(when==='death')return s.action==='draw'||s.target==='ownHero'&&typeof s.amount==='number'||s.action==='damage'&&s.target==='randomEnemy'
    if(when==='selfDamaged')return s.action==='armor'
    return when==='enter'&&(s.action==='draw'||s.target==='ownHero'||entries.at(-1)===s&&(automaticHit(s)||directed(s)||s.action==='heal'&&typeof s.amount==='number'))
  }))
}
export function anyCharacter(recipe:Recipe){
  const s=recipe.effects[0].steps[0]
  return 'action' in s&&s.target==='chosenCharacter'
}
export function describe(s:Step,bonus=0,spell=false):string{
  if('if' in s)return 'Если существо уже заморожено, '+describe(s.then[0],bonus)+'. Иначе '+describe(s.else[0],bonus)
  if(s.action==='freeze')return 'заморозьте существо'
  if(s.action==='draw')return drawText(s)
  if(s.action==='damage')return 'нанесите '+(s.amount+bonus)+' урона '+(s.target==='chosenCharacter'||s.target==='chosenUnit'?
    targetText(s):s.target==='allOthers'&&spell?'всем существам':automaticTargets[s.target])
  if(s.action==='health')return 'дайте существу +'+s.amount+' здоровья'
  if(s.action==='armor')return 'дайте своему герою '+s.amount+' брони'
  if(s.target==='chosenCharacter')return 'восстановите персонажу '+s.amount+' здоровья'
  const n=s.amount
  return 'восстановите своему герою '+(typeof n==='number'?n+' здоровья':n.factor+' здоровья за каждое вражеское существо, максимум '+n.cap)
}
export function recipeText(recipe:Recipe,bonus=0){
  return recipe.effects.filter(e=>e.when!=='death').map(({when,steps})=>{
    const prefix=when==='enter'?'Боевой клич: ':when==='selfDamaged'?'После получения урона этим существом ':''
    const line=prefix+steps.map(s=>describe(s,bonus,when==='play')).join(', затем ')
    return line.charAt(0).toUpperCase()+line.slice(1)+'.'
  }).join(' ')
}
