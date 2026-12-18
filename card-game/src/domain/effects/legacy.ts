import {validRules,type Rules} from '../abilityBuilder.ts'
import type {Card} from '../cards.ts'
import type {Recipe} from './model.ts'

// Only lossless mappings are allowed. Never flatten a conditional or a sequence.
export function editorRules(card:Card,recipe:Recipe):Rules{
  if(card.kind!=='creature'||recipe.version!==2)throw Error('Неподдерживаемый шаблон')
  const rules:Rules={}
  for(const key of recipe.keywords){
    if(key!=='taunt'||rules.taunt)throw Error('Неизвестное или повторное ключевое слово')
    rules.taunt=true
  }
  for(const {when,steps} of recipe.effects){
    if(steps.length!==1)throw Error('Нужна последовательность действий')
    const step=steps[0]
    if('if' in step)throw Error('Нужно ветвление')
    if(when==='enter'&&step.action==='heal'&&step.target==='chosenCharacter'&&typeof step.amount==='number'&&!rules.cry){
      rules.cry='heal'
      rules.cryValue=step.amount
    }else if(when==='death'&&step.action==='damage'&&step.target==='randomEnemy'&&!rules.rattle){
      rules.rattle='random'
      rules.rattleValue=step.amount
    }else throw Error('Нет точного соответствия в редакторе')
  }
  if(!validRules(card,rules))throw Error('Недопустимые параметры способности')
  return rules
}
