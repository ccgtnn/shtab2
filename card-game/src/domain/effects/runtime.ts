import type {Card} from '../cards.ts'
import type {Recipe,Step} from './model.ts'
import {validRecipe} from './validate.ts'

// Only admit combinations the arena can execute fully. Legacy rules stay separate.
function aimed(step:Step):boolean{
  if('if' in step)return step.then.length===1&&step.else.length===1&&aimed(step.then[0])&&aimed(step.else[0])
  return step.target==='chosenUnit'&&(step.action==='freeze'||step.action==='damage')
}
export function supported(card:Card,value:unknown):value is Recipe{
  if(!validRecipe(value)||card.token||!value.effects.length)return false
  if(card.kind==='spell'){
    if(value.keywords.length||value.effects.length!==1||!['spark','bolt','fireball'].includes(card.spell))return false
    const {when,steps}=value.effects[0],s=steps[0]
    return when==='play'&&steps.length===1&&(aimed(s)||('action' in s&&s.action==='damage'&&s.target==='chosenCharacter'))
  }
  return value.effects.every(({when,steps})=>steps.every(s=>'action' in s&&s.target==='ownHero'&&
    (when==='enter'&&s.action==='heal'||when==='selfDamaged'&&s.action==='armor')))
}
export function anyCharacter(recipe:Recipe){
  const s=recipe.effects[0].steps[0]
  return 'action' in s&&s.target==='chosenCharacter'
}
function describe(s:Step,bonus:number):string{
  if('if' in s)return 'Если существо уже заморожено, '+describe(s.then[0],bonus)+'. Иначе '+describe(s.else[0],bonus)
  if(s.action==='freeze')return 'заморозьте существо'
  if(s.action==='damage')return 'нанесите '+(s.amount+bonus)+' урона '+(s.target==='chosenCharacter'?'любому персонажу':'существу')
  if(s.action==='armor')return 'дайте своему герою '+s.amount+' брони'
  const n=s.amount
  return 'восстановите своему герою '+(typeof n==='number'?n+' здоровья':n.factor+' здоровья за каждое вражеское существо, максимум '+n.cap)
}
export function recipeText(recipe:Recipe,bonus=0){
  return (recipe.keywords.includes('taunt')?'Провокация. ':'')+recipe.effects.map(({when,steps})=>{
    const prefix=when==='enter'?'При выходе ':when==='selfDamaged'?'После получения урона этим существом ':''
    const line=prefix+steps.map(s=>describe(s,bonus)).join(', затем ')
    return line.charAt(0).toUpperCase()+line.slice(1)+'.'
  }).join(' ')
}
