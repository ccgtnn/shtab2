import {keywords,passiveKey,validRules} from '../abilityBuilder.ts'
import type {Recipe} from './model.ts'

type Row=Record<string,unknown>
const row=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v)
const exact=(v:Row,...keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))
const amount=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=99
function filter(f:unknown,unit:boolean){
  if(!row(f)||!['either','enemy','ally'].some(k=>k===f.side)||!['any','full','wounded'].some(k=>k===f.health))return false
  if(!('limit' in f))return exact(f,'side','health')
  const l=f.limit
  return exact(f,'side','health','limit')&&row(l)&&exact(l,'stat','op','value')&&
    (l.stat==='health'||unit&&l.stat==='attack')&&(l.op==='min'||l.op==='max')&&amount(l.value)
}
function steps(items:unknown,depth=0):boolean{
  return depth<=3&&Array.isArray(items)&&items.length>0&&items.length<=8&&items.every(s=>{
    if(!row(s))return false
    if(s.if==='chosenFrozen')return exact(s,'if','then','else')&&steps(s.then,depth+1)&&steps(s.else,depth+1)
    if(s.action==='freeze')return exact(s,'action','target')&&s.target==='chosenUnit'
    if('filter' in s)return depth===0&&s.action==='damage'&&(s.target==='chosenCharacter'||s.target==='chosenUnit')&&
      exact(s,'action','target','amount','filter')&&amount(s.amount)&&filter(s.filter,s.target==='chosenUnit')
    if(!exact(s,'action','target','amount'))return false
    const n=s.amount
    if(s.action==='draw')return (s.target==='deck'||s.target==='spellDeck'||s.target==='expensiveDeck')&&amount(n)
    if(s.action==='damage')return ['randomEnemy','randomEnemyUnit','enemyUnits','allOthers','chosenCharacter','chosenUnit'].some(t=>t===s.target)&&amount(n)
    if(s.action==='health')return depth===0&&s.target==='chosenUnit'&&amount(n)
    if(s.action==='armor')return s.target==='ownHero'&&amount(n)
    return s.action==='heal'&&(s.target==='chosenCharacter'||s.target==='ownHero')&&
      (amount(n)||row(n)&&exact(n,'count','factor','cap')&&n.count==='enemyUnits'&&amount(n.factor)&&amount(n.cap))
  })
}

export function validRecipe(v:unknown):v is Recipe{
  if(!row(v))return false
  if('passive' in v){
    const p=v.passive
    if(!row(p)||!Object.keys(p).length||!Object.keys(p).every(passiveKey)||
       !validRules({kind:'creature'},p))return false
  }
  return exact(v,'version','keywords','effects',...('passive' in v?['passive']:[]))&&v.version===2&&
    Array.isArray(v.keywords)&&v.keywords.length<=Object.keys(keywords).length&&
    new Set(v.keywords).size===v.keywords.length&&v.keywords.every(k=>typeof k==='string'&&Object.hasOwn(keywords,k))&&
    !(v.keywords.includes('charge')&&v.keywords.includes('rush'))&&
    Array.isArray(v.effects)&&v.effects.length<=8&&v.effects.every(e=>row(e)&&exact(e,'when','steps')&&
      ['enter','death','play','selfDamaged'].some(t=>e.when===t)&&steps(e.steps))
}
