import {tribes} from '../abilityBuilder.ts'
import type {Step,Recipe,Filter} from './model.ts'

export type HitStep=Extract<Step,{action:'damage'}>

export const unitOnly=(target:unknown)=>target!=='chosenCharacter'&&target!=='randomEnemy'&&target!=='allEnemies'
export const fixedEnemy=(target:unknown)=>target==='allEnemies'||target==='enemyUnits'||target==='randomEnemy'||target==='randomEnemyUnit'

export function directed(step?:Step):step is HitStep&{target:'chosenUnit'|'chosenCharacter'}{
  return !!step&&'action' in step&&step.action==='damage'&&(step.target==='chosenUnit'||step.target==='chosenCharacter')
}
export function directedCry(recipe?:Recipe){
  const s=selectedStep(recipe)
  if(s&&'if' in s&&s.if==='matches')return s
  if(s&&'action' in s&&(s.action==='hunt'||s.action==='buffUnit'||s.action==='destroy'||s.action==='create')&&s.target==='chosenUnit')return s
  if(s&&'action' in s&&s.action==='reinforce'&&s.target!=='free')return s
  if(s&&'part' in s)return s
  return directed(s)?s:undefined
}

export type Candidate={burning?:boolean,frozen:boolean,tribe?:Filter['tribe'],ally:boolean,hero:boolean,hp:number,max:number,power:number}
export function matches(f:Filter,t:Candidate){
  if(f.side!=='either'&&t.ally!==(f.side==='ally'))return false
  if(f.health==='wounded'&&t.hp>=t.max||f.health==='full'&&t.hp<t.max)return false
  if(f.frozen!==undefined&&f.frozen!==t.frozen)return false
  if(f.burning!==undefined&&f.burning!==!!t.burning)return false
  if(f.tribe&&(t.hero||t.tribe!==f.tribe))return false
  if(!f.limit)return true
  const {stat,op,value}=f.limit
  if(stat==='attack'&&t.hero)return false
  const n=stat==='attack'?t.power:t.hp
  return op==='min'?n>=value:n<=value
}
export function selectedStep(recipe?:Recipe){
  return recipe?.effects.filter(e=>e.when==='enter'||e.when==='play').at(-1)?.steps.at(-1)
}
export function selectionFilter(recipe?:Recipe){
  const s=selectedStep(recipe)
  return s&&'filter' in s?s.filter:undefined
}
export function restricted(f:Filter){
  return f.side!=='either'||f.health!=='any'||f.burning!==undefined||f.frozen!==undefined||!!f.tribe||!!f.limit
}
// A filter can make one branch unreachable. Keep the draft editable while explaining why.
export function branchHint(f:Filter|undefined,test:Filter){
  if(!f)return ''
  const impossible='С этими ограничениями всегда срабатывает «Иначе».'
  let guaranteed=true
  for(const key of ['side','health','tribe','frozen','burning'] as const){
    const a=f[key],b=test[key]
    if(b===undefined||b==='either'||b==='any')continue
    if(a===undefined||a==='either'||a==='any')guaranteed=false
    else if(a!==b)return impossible
  }
  if(test.limit){
    const a=f.limit,b=test.limit
    if(!a||a.stat!==b.stat)return ''
    const tighter=b.op==='min'?a.value>=b.value:a.value<=b.value
    if(a.op!==b.op&&!tighter)return impossible
    if(a.op!==b.op||!tighter)guaranteed=false
  }
  return guaranteed?'С этими ограничениями всегда срабатывает «Да».':''
}
export function conditionText(f:Filter){
  const parts:string[]=[]
  if(f.side!=='either')parts.push(f.side==='ally'?'цель на вашей стороне':'цель на стороне противника')
  if(f.health!=='any')parts.push(f.health==='wounded'?'цель ранена':'у цели полное здоровье')
  if(f.frozen!==undefined)parts.push(f.frozen?'цель заморожена':'цель не заморожена')
  if(f.burning!==undefined)parts.push(f.burning?'цель горит':'цель не горит')
  if(f.tribe)parts.push('цель — '+tribes[f.tribe])
  if(f.limit){
    const {stat,op,value}=f.limit
    parts.push((stat==='attack'?'атака':'здоровье')+' цели '+value+(op==='min'?' или больше':' или меньше'))
  }
  return parts.join(' и ')
}
export function targetText(s:{target:string,filter?:Filter}){
  const f=s.filter
  const unit=s.target==='chosenUnit'
  if(!f)return unit?'существу':'любому персонажу'
  const noun=unit?{enemy:'вражескому существу',ally:'союзному существу',either:'существу'}:
    {enemy:'противнику',ally:'союзному персонажу',either:'персонажу'}
  let text=(f.health==='wounded'?'раненому ':'')+noun[f.side]
  if(f.frozen!==undefined)text=(f.frozen?'замороженному ':'незамороженному ')+text
  if(f.burning!==undefined)text=(f.burning?'горящему ':'негорящему ')+text
  if(f.tribe)text+=' типа «'+tribes[f.tribe]+'»'
  if(f.health==='full')text+=' с полным здоровьем'
  if(f.limit){
    const {stat,op,value}=f.limit
    text+=(f.health==='full'?' и ':' с ')+(stat==='attack'?'атакой ':'запасом здоровья ')+value+(op==='min'?' или больше':' или меньше')
  }
  return text
}

export function presenceText(f:Filter){
  const {burning,frozen,side,health,tribe,limit}=f
  const unit=!!tribe||limit?.stat==='attack'
  const who=unit?{enemy:'вражеское существо',ally:'союзное существо',either:'существо'}:
    {enemy:'противник',ally:'союзник',either:'персонаж'}
  const status=burning===undefined?'':(burning?'горящ':'негорящ')+(unit?'ее ':'ий ')
  const ice=frozen===undefined?'':(frozen?'замороженн':'незамороженн')+(unit?'ое ':'ый ')
  const rest={health,tribe,limit,side:'either' as const}
  return 'если на поле есть '+status+ice+who[side]+(restricted(rest)?' ('+conditionText(rest)+')':'')
}

export function hasSurvivor(test:Filter,board:readonly Candidate[],ownerIsAlly=true){
  return board.some(t=>t.hp>0&&matches(test,{...t,ally:t.ally===ownerIsAlly}))
}
