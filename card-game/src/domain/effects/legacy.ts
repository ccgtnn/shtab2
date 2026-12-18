import {keywords,passiveKey,validRules,type Rules} from '../abilityBuilder.ts'
import type {Card} from '../cards.ts'
import type {Recipe} from './model.ts'

// Only lossless mappings are allowed. Never flatten a conditional or a sequence.
export function editorRules(card:Card,recipe:Recipe):Rules{
  if(card.kind!=='creature'||recipe.version!==2)throw Error('Неподдерживаемый шаблон')
  const rules:Rules={...recipe.passive}
  for(const key of recipe.keywords){
    if(!Object.hasOwn(keywords,key)||rules[key])throw Error('Неизвестное или повторное ключевое слово')
    rules[key]=true
  }
  for(const {when,steps} of recipe.effects){
    if(steps.length!==1)throw Error('Нужна последовательность действий')
    const step=steps[0]
    if('filter' in step)throw Error('Ограничения цели требуют рецепта')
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

// Offer the new controls only when every existing property has an exact equivalent.
export function editableRecipe(rules:Rules):Recipe|undefined{
  const {cry,cryValue,rattle,rattleValue,...rest}=rules
  if(cry&&cry!=='heal'||rattle&&rattle!=='random')return
  const recipe:Recipe={version:2,keywords:[],effects:[]}
  for(const key of Object.keys(rest)){
    if(Object.hasOwn(keywords,key))recipe.keywords.push(key as keyof typeof keywords)
    else if(passiveKey(key)){
      recipe.passive??={}
      Object.assign(recipe.passive,{[key]:rest[key as keyof typeof rest]})
    }else return
  }
  if(cry&&cryValue)recipe.effects.push({when:'enter',steps:[{action:'heal',target:'chosenCharacter',amount:cryValue}]})
  if(rattle&&rattleValue)recipe.effects.push({when:'death',steps:[{action:'damage',target:'randomEnemy',amount:rattleValue}]})
  return recipe
}
