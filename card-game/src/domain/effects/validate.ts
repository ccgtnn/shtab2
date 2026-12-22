import {modes,traits,type Mode} from './reinforcement.ts'
import {bonusSpells} from './drawText.ts'
import {validControl} from './control.ts'
import {combined,validCombined} from './combined.ts'
import {validTrap} from './secrets.ts'
import {validMana} from './mana.ts'
import {validSearch} from './drawSearch.ts'
import {validFrost} from './frostGroup.ts'
import {validSchoolPrice} from './schoolPrice.ts'
import {validPlayFilter,validFirstPrice} from './playHistory.ts'
import {validEquipment} from './equipment.ts'
import {validChoice} from './cardChoice.ts'
import {validCopy} from './cardCopy.ts'
import {validGroup} from './groupStats.ts'
import {destroyTargets} from './destroy.ts'
import {validCreation} from './creation.ts'
import {validDelta} from './price.ts'
import {validPart} from './unitChanges.ts'
import {burnGroups,multiplied,sides} from './modifiers.ts'
import {validEvent} from './events.ts'
import {validOperations} from './sequence.ts'
import {limits,triggers} from './registry.ts'
import {restricted,unitOnly,fixedEnemy} from './filters.ts'
import {auraTargets,tribes,auras,keywords,passiveKey,validRules} from '../abilityBuilder.ts'
import type {Recipe,Filter} from './model.ts'

type Row=Record<string,unknown>
const row=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v)
const exact=(v:Row,...keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))
const amount=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=99
function filter(f:unknown,unit:boolean):f is Filter{
  if(!row(f)||!['either','enemy','ally'].some(k=>k===f.side)||!['any','full','wounded'].some(k=>k===f.health))return false
  if('tribe' in f&&(!unit||typeof f.tribe!=='string'||!Object.hasOwn(tribes,f.tribe)))return false
  if('frozen' in f&&typeof f.frozen!=='boolean')return false
  if('burning' in f&&typeof f.burning!=='boolean')return false
  if(!Object.keys(f).every(k=>['side','health','limit','frozen','burning','tribe'].includes(k)))return false
  if(!('limit' in f))return true
  const l=f.limit
  return row(l)&&exact(l,'stat','op','value')&&
    (l.stat==='health'||unit&&l.stat==='attack')&&(l.op==='min'||l.op==='max')&&amount(l.value)
}
function steps(items:unknown,depth=0):boolean{
  return depth<=3&&Array.isArray(items)&&items.length>0&&items.length<=limits.steps&&items.every(s=>{
    if(!row(s))return false
    if(s.if==='chosenFrozen')return exact(s,'if','then','else')&&steps(s.then,depth+1)&&steps(s.else,depth+1)
    const direct=s.target==='chosenCharacter'||s.target==='chosenUnit'
    const unit=unitOnly(s.target)
    if(s.action==='reinforce')return !depth&&exact(s,'action','mode','target')&&typeof s.mode==='string'&&Object.hasOwn(modes,s.mode)&&s.target===modes[s.mode as Mode][1]
    const extra='filter' in s?['filter']:[]
    if('filter' in s){
      if(depth!==0||!filter(s.filter,unit))return false
      if(!direct&&s.action!=='groupStats'&&s.action!=='destroy'&&(s.action!=='damage'||(fixedEnemy(s.target)?s.filter.side!=='either':s.target!=='allOthers')))return false
    }
    if(typeof s.action==='string'&&Object.hasOwn(combined,s.action))return !depth&&validCombined(s)
    if(s.action==='chargeWith'||s.action==='recruit'){
      if(depth||typeof s.tribe!=='string'||!Object.hasOwn(tribes,s.tribe))return false
      return s.action==='chargeWith'?s.target==='self'&&exact(s,'action','target','tribe'):
        s.target==='free'&&amount(s.amount)&&Number(s.amount)<=7&&(s.maxCost===0||amount(s.maxCost))&&exact(s,'action','target','tribe','amount','maxCost')
    }
    if(s.action==='hunt')return !depth&&s.target==='chosenUnit'&&(s.mode==='mark'?exact(s,'action','target','mode'):
      (s.mode==='hit'||s.mode==='execute')&&amount(s.amount)&&exact(s,'action','target','mode','amount'))
    if(s.action==='buffUnit')return !depth&&s.target==='chosenUnit'&&amount(s.amount)&&exact(s,'action','target','amount',...extra)
    if(s.action==='selfHit'||s.action==='enemyWave')return !depth&&s.target===(s.action==='selfHit'?'ownHero':'allEnemies')&&amount(s.amount)&&exact(s,'action','target','amount')
    if(s.action==='reflect')return !depth&&s.target==='enemyHero'&&exact(s,'action','target')
    if(s.action==='combo')return !depth&&s.target==='self'&&amount(s.amount)&&
      (s.mode==='buff'||s.mode==='perCard'||s.mode==='draw')&&exact(s,'action','target','mode','amount')
    if(s.action==='playSecret'||s.action==='rearm')return !depth&&s.target==='free'&&exact(s,'action','target')
    if(s.action==='retaliate')return !depth&&s.target==='randomEnemy'&&amount(s.amount)&&exact(s,'action','target','amount')
    if(s.action==='secret'&&'mode' in s)return !depth&&validTrap(s)
    if(s.action==='mana')return !depth&&validMana(s)
    if(s.action==='healSelf')return !depth&&s.target==='self'&&amount(s.amount)&&exact(s,'action','target','amount')
    if(s.action==='secret')return !depth&&s.target==='free'&&amount(s.threshold)&&exact(s,'action','target','threshold')
    if(s.action==='restoreShield')return !depth&&s.target==='shieldedUnit'&&exact(s,'action','target')
    if(s.action==='healGrowth')return !depth&&s.target==='healedUnit'&&amount(s.amount)&&exact(s,'action','target','amount')
    if(s.action==='splash')return !depth&&s.target==='chosenCharacter'&&amount(s.amount)&&amount(s.adjacent)&&
      exact(s,'action','target','amount','adjacent')
    if(s.action==='armorVolley')return !depth&&s.target==='allOthers'&&amount(s.amount)&&amount(s.armor)&&amount(s.extra)&&
      exact(s,'action','target','amount','armor','extra')
    if(s.action==='markDraw')return !depth&&s.target==='chosenUnit'&&amount(s.amount)&&exact(s,'action','target','amount')
    if(s.action==='draw'&&'frozenBonus' in s)return !depth&&s.target==='deck'&&amount(s.amount)&&
      exact(s,'action','target','amount','frozenBonus')&&typeof s.frozenBonus==='string'&&Object.hasOwn(bonusSpells,s.frozenBonus)
    if(s.action==='control')return !depth&&validControl(s)
    if(s.action==='freezeGroup')return !depth&&validFrost(s)
    if(s.action==='schoolPrice')return !depth&&validSchoolPrice(s)
    if(s.action==='groupStats')return !depth&&exact(s,'action','target','attack','health','duration',...extra)&&validGroup(s)&&
      (s.target!=='neighbors'||!s.filter||(s.filter as Filter).side!=='enemy')
    if(s.action==='destroy')return !depth&&exact(s,'action','target',...extra)&&
      typeof s.target==='string'&&Object.hasOwn(destroyTargets,s.target)
    if(s.action==='chooseCard')return !depth&&validChoice(s)
    if(s.action==='copyCards')return !depth&&validCopy(s)
    if(s.action==='create')return !depth&&validCreation(s)
    if(s.action==='sequence')return depth===0&&(s.target==='free'||s.target==='chosenUnit'||s.target==='chosenCharacter')&&
      exact(s,'action','target','steps',...extra)&&validOperations(s.target,s.steps)
    if(s.if==='matches')return depth===0&&direct&&exact(s,'if','target','test','then','else',...extra)&&
      filter(s.test,unit)&&restricted(s.test)&&steps(s.then,1)&&steps(s.else,1)
    if(s.action==='copyStats'||s.action==='cleanse')return !depth&&s.target==='chosenUnit'&&
      exact(s,'action','target','part',...extra)&&validPart(s.action,s.part)
    if(s.action==='grantShield')return !depth&&s.target==='randomAllyUnit'&&exact(s,'action','target')
    if(s.action==='returnSelf')return !depth&&s.target==='self'&&exact(s,'action','target')
    if(s.action==='burn')return !depth&&typeof s.target==='string'&&Object.hasOwn(burnGroups,s.target)&&amount(s.amount)&&exact(s,'action','target','amount')
    if(s.action==='freeze')return exact(s,'action','target',...extra)&&s.target==='chosenUnit'
    if(s.action==='attack')return s.target==='self'&&amount(s.amount)&&(s.duration==='turn'||s.duration==='board')&&exact(s,'action','target','amount','duration')
    if(s.action==='growth'||s.action==='mend')return s.target===(s.action==='growth'?'self':'mostWounded')&&amount(s.amount)&&exact(s,'action','target','amount')
    if(s.action==='draw'&&s.target==='search')return !depth&&amount(s.amount)&&validSearch(s)
    if(s.action==='setAttack')return !depth&&s.target==='chosenUnit'&&s.duration==='turn'&&
      (s.from==='hp'||s.from==='maxHP')&&exact(s,'action','target','from','duration',...extra)
    if(s.action==='health'&&s.enemyWard==='nextStart')extra.push('enemyWard')
    if('previous' in s){
      const p=s.previous
      if(depth||!direct||s.action!=='damage'||!row(p)||!exact(p,'filter','amount')||!validPlayFilter(p.filter)||!amount(p.amount))return false
      extra.push('previous')
    }
    if(!exact(s,'action','target','amount',...extra))return false
    const n=s.amount
    if(s.action==='draw')return (s.target==='deck'||s.target==='spellDeck'||s.target==='expensiveDeck')&&amount(n)
    if(s.action==='damage')return ['allEnemies','randomEnemy','randomEnemyUnit','enemyUnits','allOthers','chosenCharacter','chosenUnit'].some(t=>t===s.target)&&amount(n)
    if(s.action==='health')return depth===0&&s.target==='chosenUnit'&&amount(n)
    if(s.action==='armor')return s.target==='ownHero'&&amount(n)
    return s.action==='heal'&&(s.target==='chosenCharacter'||s.target==='ownHero')&&
      (amount(n)||row(n)&&exact(n,'count','factor','cap')&&n.count==='enemyUnits'&&amount(n.factor)&&amount(n.cap))
  })
}

function validAura(a:unknown){
  if(row(a)&&a.kind==='multiply')return exact(a,'kind','effect','side','factor')&&
    typeof a.effect==='string'&&Object.hasOwn(multiplied,a.effect)&&typeof a.side==='string'&&Object.hasOwn(sides,a.side)&&amount(a.factor)&&a.factor!==1
  if(!row(a)||typeof a.kind!=='string'||!Object.hasOwn(auras,a.kind))return false
  switch(a.kind){
    case 'tax':case 'discount':return exact(a,'kind','amount')&&amount(a.amount)
    case 'neighbors':return exact(a,'kind','attack')&&amount(a.attack)
    case 'void':return exact(a,'kind','attack','health')&&amount(a.attack)&&amount(a.health)
    case 'beastCharge':case 'otherBeasts':{
      const keys=['kind']
      if(a.kind==='otherBeasts'){
        if(!amount(a.attack))return false
        keys.push('attack')
        if('health' in a){if(!amount(a.health))return false;keys.push('health')}
        if('rush' in a){if(a.rush!==true)return false;keys.push('rush')}
      }
      if('self' in a){if(typeof a.self!=='boolean')return false;keys.push('self')}
      if('target' in a){
        if(typeof a.target!=='string'||!Object.hasOwn(auraTargets,a.target))return false
        keys.push('target')
      }
      return exact(a,...keys)
    }
    default:return false
  }
}

export function validRecipe(v:unknown):v is Recipe{
  if(!row(v))return false
  if(v.version===3){
    if(!Array.isArray(v.auras)||v.auras.length>limits.auras||!v.auras.every(validAura))return false
  }else if(v.version!==2)return false
  if('passive' in v){
    const p=v.passive
    if(!row(p)||!Object.keys(p).length||!Object.keys(p).every(k=>passiveKey(k)&&(v.version===2||!k.startsWith('aura')))||
       !validRules({kind:'creature'},p))return false
  }
  if('equipment' in v&&(v.version!==3||!validEquipment(v.equipment)))return false
  if('firstPrice' in v&&(v.version!==3||!validFirstPrice(v.firstPrice)))return false
  if('trait' in v&&(v.version!==3||typeof v.trait!=='string'||!Object.hasOwn(traits,v.trait)))return false
  return exact(v,...('trait' in v?['trait']:[]),...('firstPrice' in v?['firstPrice']:[]),...('equipment' in v?['equipment']:[]),'version','keywords','effects',...('passive' in v?['passive']:[]),...(v.version===3?['auras']:[]))&&
    Array.isArray(v.keywords)&&v.keywords.length<=Object.keys(keywords).length&&
    new Set(v.keywords).size===v.keywords.length&&v.keywords.every(k=>typeof k==='string'&&Object.hasOwn(keywords,k))&&
    !(v.keywords.includes('charge')&&v.keywords.includes('rush'))&&
    Array.isArray(v.effects)&&v.effects.length<=limits.blocks&&v.effects.every(e=>row(e)&&
      (e.when==='play'&&v.version===2||typeof e.when==='string'&&Object.hasOwn(triggers,e.when))&&steps(e.steps)&&
      (e.steps as Row[]).every(s=>{
        if(typeof s.action==='string'&&Object.hasOwn(combined,s.action))return e.when==='play'
        if(s.action==='reinforce')return modes[s.mode as Mode][0]===e.when&&v.version===(e.when==='play'?2:3)&&(e.steps as Row[]).length===1&&(v.effects as Row[]).length===1
        if(s.action==='selfHit')return v.version===3&&e.when==='enter'
        if(s.action==='enemyWave')return v.version===3&&e.when==='turnEnd'
        if(s.action==='reflect')return v.version===3&&e.when==='heroDamaged'
        if(s.action==='retaliate'&&e.when==='shieldLost')return v.version===3
        if(s.action==='retaliate'||s.action==='rearm')return v.version===3&&e.when==='secretTriggered'
        if(s.action==='chargeWith'||s.action==='recruit'||s.action==='hunt'||s.action==='combo'||s.action==='playSecret'||s.action==='buffUnit')return e.when==='enter'&&v.version===3
        if(s.action==='mana')return e.when==='play'||v.version===3&&e.when==='death'&&s.mode==='empty'
        if(s.action==='healSelf')return v.version===3&&e.when==='killUnit'
        if(s.action==='secret')return e.when==='play'&&v.version===2&&(e.steps as Row[]).length===1&&(v.effects as Row[]).length===1&&exact(e,'when','steps')
        if(s.action==='restoreShield')return v.version===3&&e.when==='shieldLost'
        if(s.action==='healGrowth')return v.version===3&&e.when==='allyHealed'
        if(s.action==='splash'||s.action==='armorVolley'||s.action==='markDraw'||'frozenBonus' in s)return e.when==='play'
        if(s.action==='setAttack'||'enemyWard' in s)return e.when==='play'
        if(s.action==='control')return s.target==='chosenUnit'?e.when==='play':v.version===3&&e.when==='death'
        if(s.action==='schoolPrice')return v.version===3&&e.when==='enter'
        if(s.action==='freezeGroup')return e.when==='play'||v.version===3&&e.when==='enter'
        if('previous' in s&&e.when!=='play')return false
        if(s.action==='copyCards')return e.when==='play'||v.version===3
        if(s.action==='groupStats')return e.when==='play'?s.target==='allUnits':
          v.version===3&&e.when!=='death'&&!(e.when==='turnEnd'&&s.duration==='turn')
        if(s.action==='chooseCard'||s.action==='destroy')return e.when==='play'||v.version===3&&e.when==='enter'
        if(s.action==='create'&&('beforeBuff' in s||'emptyDraw' in s))return e.when==='play'
        if(s.action==='create')return e.when==='play'||v.version===3&&(e.when==='enter'||
          s.target==='free'&&(e.when==='turnEnd'||(e.when==='heroDamaged'||e.when==='death')&&s.zone==='board'&&!s.grant))
        if(s.action==='grantShield'||s.action==='returnSelf')return v.version===3&&e.when==='death'
        if(s.action==='burn'||'part' in s)return v.version===3&&e.when==='enter'
        return true
      })&&
      ('price' in e?e.when==='play'&&exact(e,'when','steps','price')&&row(e.price)&&exact(e.price,'delta','test')&&
        validDelta(e.price.delta)&&e.price.delta!==0&&filter(e.price.test,true):
       'requires' in e?v.version===3&&e.when==='death'&&exact(e,'when','steps','requires')&&filter(e.requires,true):validEvent(e,v.version)))
}
