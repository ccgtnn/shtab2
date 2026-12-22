import {traits,modes} from './reinforcement.ts'
import {tribes} from '../abilityBuilder.ts'
import {combinedText,isCombined} from './combined.ts'
import {trapText} from './secrets.ts'
import {manaText} from './mana.ts'
import {controlText} from './control.ts'
import {frostText} from './frostGroup.ts'
import {schoolPriceText} from './schoolPrice.ts'
import {firstPriceText,previousText} from './playHistory.ts'
import {gearRules,gearText,weaponRules,unitRules} from './equipment.ts'
import {choiceText} from './cardChoice.ts'
import {copyText} from './cardCopy.ts'
import {groupText} from './groupStats.ts'
import {destroyText} from './destroy.ts'
import {creationText} from './creation.ts'
import {ruleText} from './price.ts'
import {parts,removable} from './unitChanges.ts'
import {burnGroups} from './modifiers.ts'
import {eventText} from './events.ts'
import {drawText} from './drawText.ts'
import {sequenceText} from './sequenceText.ts'
import {targetText,conditionText} from './filters.ts'
import type {Card} from '../cards.ts'
import type {Recipe,Step} from './model.ts'
import {acceptsStep,validBranches} from './registry.ts'
import {validRecipe} from './validate.ts'

// Only admit combinations the arena can execute fully. Legacy rules stay separate.
function aimed(step:Step):boolean{
  if('if' in step&&step.if==='matches')return validBranches(step,true)
  if('if' in step)return step.then.length===1&&step.else.length===1&&aimed(step.then[0])&&aimed(step.else[0])
  return step.target==='chosenUnit'&&(step.action==='freeze'||step.action==='damage')
}
export const automaticTargets={
  allEnemies:'всем противникам',randomEnemy:'случайному противнику',randomEnemyUnit:'случайному вражескому существу',
  enemyUnits:'всем вражеским существам',allOthers:'всем остальным существам'
}
export function automaticHit(s:Step){
  return 'action' in s&&s.action==='damage'&&Object.hasOwn(automaticTargets,s.target)
}
export {drawText} from './drawText.ts'
export function supported(card:Card,value:unknown):value is Recipe{
  if(!validRecipe(value)||card.token)return false
  if(card.kind==='weapon')return value.version===3&&!value.firstPrice&&!value.passive&&!value.auras.length&&!value.keywords.length&&
    !value.effects.length&&gearRules(value).every(s=>Object.hasOwn(weaponRules,s.kind))
  if(!gearRules(value).every(s=>Object.hasOwn(unitRules,s.kind)))return false
  if(card.kind==='spell'){
    if(value.version!==2||value.passive||value.keywords.length||value.effects.length!==1||!['spark','bolt','fireball'].includes(card.spell))return false
    const {when,steps}=value.effects[0],s=steps[0]
    return when==='play'&&steps.length===1&&(aimed(s)||automaticHit(s)||('action' in s&&(isCombined(s)||s.action==='reinforce'||s.action==='mana'||s.action==='secret'||s.action==='splash'||s.action==='armorVolley'||s.action==='markDraw'||s.action==='control'||s.action==='freezeGroup'||s.action==='chooseCard'||s.action==='copyCards'||s.action==='groupStats'||s.action==='destroy'||s.action==='create'||s.action==='sequence'||s.action==='setAttack'||s.action==='health'||s.action==='draw'||s.action==='damage'&&s.target==='chosenCharacter')))
  }
  if(value.version===2&&value.effects.filter(e=>e.when==='death').length>1)return false
  const entries=value.effects.filter(e=>e.when==='enter').flatMap(e=>e.steps)
  return value.effects.every(({when,steps})=>steps.every(s=>
    (value.version===3||!('if' in s))&&acceptsStep(when,s,entries.at(-1)===s)))
}
export function anyCharacter(recipe:Recipe){
  const s=recipe.effects[0].steps[0]
  return 'target' in s&&s.target==='chosenCharacter'
}
function damageText(n:number){
  return n+(n%10===1&&n%100!==11?' урон':' урона')
}
export function describe(s:Step,bonus=0,spell=false):string{
  if('if' in s&&s.if==='matches'){
    const yes=s.then[0],no=s.else[0]
    const line=(step:Step)=>'action' in step&&step.action==='damage'?'нанесите '+damageText(step.amount+bonus):'заморозьте цель'
    const pick=s.target==='chosenUnit'?'Выберите существо':'Выберите персонажа'
    const scope=s.filter?' ('+conditionText(s.filter)+')':''
    return pick+scope+'. Если '+conditionText(s.test)+', '+line(yes)+'. Иначе '+line(no)
  }
  if('if' in s)return 'Если существо уже заморожено, '+describe(s.then[0],bonus)+'. Иначе '+describe(s.else[0],bonus)
  const scope='filter' in s&&s.filter?' (только если '+conditionText(s.filter)+')':''
  if(s.action==='reinforce')return modes[s.mode][2]
  if(isCombined(s))return combinedText(s,bonus)
  if(s.action==='buffUnit')return 'дайте другому существу +'+s.amount+'/+'+s.amount+scope
  if(s.action==='mana')return manaText(s)
  if(s.action==='chargeWith')return 'получает Рывок, если у вас есть другое существо типа «'+tribes[s.tribe]+'»'
  if(s.action==='recruit')return 'призовите из колоды '+s.amount+' случайных существ типа «'+tribes[s.tribe]+'» стоимостью до '+s.maxCost+' маны каждое'
  if(s.action==='hunt'){
    if(s.mode==='mark')return 'отметьте вражеское существо. Оно получает на 1 больше урона'
    if(s.mode==='hit')return 'нанесите отмеченному врагу '+s.amount+' урона ('+(s.amount+1)+' с Меткой)'
    return 'уничтожьте отмеченное вражеское существо и нанесите вражескому герою урон в размере его атаки, максимум '+s.amount
  }
  if(s.action==='selfHit')return 'нанесите вашему герою '+s.amount+' урона'
  if(s.action==='reflect')return 'нанесите столько же урона вражескому герою'
  if(s.action==='enemyWave')return 'нанесите '+s.amount+' урона всем противникам'
  if(s.action==='combo'){
    const stats='получает +'+s.amount+'/+'+s.amount
    return s.mode==='perCard'?stats+' за каждую другую карту, разыгранную вами в этот ход':
      'серия приёмов — '+(s.mode==='buff'?stats:drawText({action:'draw',target:'deck',amount:s.amount}))
  }
  if(s.action==='playSecret')return 'разыграйте случайный секрет из вашей колоды'
  if(s.action==='rearm')return 'установите копию сработавшего секрета'
  if(s.action==='retaliate')return 'нанесите '+s.amount+' урона случайному противнику'
  if(s.action==='secret'&&'mode' in s)return trapText(s)
  if(s.action==='healSelf')return 'восстанавливает себе '+s.amount+' здоровья'
  if(s.action==='secret')return 'секрет. Если после получения урона у вашего героя осталось от 1 до '+s.threshold+' ОЗ, предотвратите весь последующий урон герою до конца хода'
  if(s.action==='restoreShield')return 'восстановите этому существу божественный щит'
  if(s.action==='healGrowth')return 'увеличьте его максимальное и текущее здоровье на величину восстановленного здоровья'+(s.amount===1?'':' × '+s.amount)
  if(s.action==='splash')return 'нанесите выбранному противнику '+(s.amount+bonus)+' урона и '+(s.adjacent+bonus)+' урона соседним с ним существам'
  if(s.action==='armorVolley')return 'нанесите всем существам '+(s.amount+bonus)+' урона. Можете потратить '+s.armor+' брони, чтобы нанести выжившим ещё '+(s.extra+bonus)+' урона'
  if(s.action==='markDraw')return 'отметьте вражеское существо. После его гибели '+drawText({action:'draw',target:'deck',amount:s.amount})
  if(s.action==='control')return controlText(s)
  if(s.action==='freezeGroup')return frostText(s,spell?bonus:0)
  if(s.action==='schoolPrice')return schoolPriceText(s)
  if(s.action==='chooseCard')return choiceText(s)
  if(s.action==='copyCards')return copyText(s)
  if(s.action==='groupStats')return groupText(s)
  if(s.action==='destroy')return destroyText(s,spell)
  if(s.action==='create')return creationText(s)
  if(s.action==='copyStats')return 'скопируйте '+parts[s.part]+' выбранного существа'+scope
  if(s.action==='cleanse')return 'снимите с выбранного существа '+removable[s.part]+scope
  if(s.action==='grantShield')return 'дайте случайному союзному существу божественный щит'
  if(s.action==='returnSelf')return 'верните его в руку игрока, который управлял им перед гибелью'
  if(s.action==='burn')return 'наложите горение ('+s.amount+') на '+burnGroups[s.target]
  if(s.action==='sequence')return sequenceText(s,bonus)
  if(s.action==='mend')return 'восстановите '+s.amount+' ОЗ самому раненому союзному существу'
  if(s.action==='attack')return 'это существо получает +'+s.amount+' к атаке'+(s.duration==='turn'?' до конца хода':'')
  if(s.action==='growth')return 'это существо получает +'+s.amount+' здоровья'
  if(s.action==='freeze')return 'заморозьте существо'+scope
  if(s.action==='draw')return drawText(s)
  if(s.action==='damage')return 'нанесите '+damageText(s.amount+bonus)+' '+(s.target==='chosenCharacter'||s.target==='chosenUnit'?
    targetText(s):s.target==='allOthers'&&spell?'всем существам':automaticTargets[s.target])+(s.target==='chosenCharacter'||s.target==='chosenUnit'?'':scope)+(s.previous?previousText(s.previous,bonus):'')
  if(s.action==='setAttack')return 'до конца хода атака существа'+scope+' равна его '+(s.from==='hp'?'текущему':'максимальному')+' здоровью'
  if(s.action==='health')return 'дайте '+targetText(s)+' +'+s.amount+' здоровья'+
    (s.enemyWard?'. Оно не может быть целью вражеских заклинаний до начала вашего следующего хода':'')
  if(s.action==='armor')return 'дайте своему герою '+s.amount+' брони'
  if(s.target==='chosenCharacter')return 'восстановите '+(s.filter?targetText(s):'персонажу')+' '+s.amount+' здоровья'
  const n=s.amount
  return 'восстановите своему герою '+(typeof n==='number'?n+' здоровья':n.factor+' здоровья за каждое вражеское существо, максимум '+n.cap)
}
export function recipeText(recipe:Recipe,bonus=0){
  const price=recipe.version===3&&recipe.firstPrice?firstPriceText(recipe.firstPrice):undefined
  return [...(recipe.version===3&&recipe.trait?[traits[recipe.trait]]:[]),...(price?[price]:[]),...gearRules(recipe).map(gearText),...recipe.effects.filter(e=>e.when!=='death').map(e=>{
    const {when,steps}=e
    const prefix=when==='enter'?'Боевой клич: ':when==='play'?'':eventText(e)
    const line=prefix+steps.map(s=>describe(s,bonus,when==='play')).join(', затем ')
    return line.charAt(0).toUpperCase()+line.slice(1)+'.'+(e.price?' '+ruleText(e.price):'')
  })].join(' ')
}
