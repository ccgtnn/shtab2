import type {Step,Recipe,Filter} from './model.ts'

export type HitStep=Extract<Step,{action:'damage'}>

export function directed(step?:Step):step is HitStep&{target:'chosenUnit'|'chosenCharacter'}{
  return !!step&&'action' in step&&step.action==='damage'&&(step.target==='chosenUnit'||step.target==='chosenCharacter')
}
export function directedHit(recipe?:Recipe){
  const s=recipe?.effects.filter(e=>e.when==='enter'||e.when==='play').at(-1)?.steps.at(-1)
  return directed(s)?s:undefined
}

type Candidate={ally:boolean,hero:boolean,hp:number,max:number,power:number}
export function matches(f:Filter,t:Candidate){
  if(f.side!=='either'&&t.ally!==(f.side==='ally'))return false
  if(f.health==='wounded'&&t.hp>=t.max||f.health==='full'&&t.hp<t.max)return false
  if(!f.limit)return true
  const {stat,op,value}=f.limit
  if(stat==='attack'&&t.hero)return false
  const n=stat==='attack'?t.power:t.hp
  return op==='min'?n>=value:n<=value
}
export function targetText(s:HitStep){
  const f=s.filter
  const unit=s.target==='chosenUnit'
  if(!f)return unit?'существу':'любому персонажу'
  const noun=unit?{enemy:'вражескому существу',ally:'союзному существу',either:'существу'}:
    {enemy:'противнику',ally:'союзному персонажу',either:'персонажу'}
  let text=(f.health==='wounded'?'раненому ':'')+noun[f.side]
  if(f.health==='full')text+=' с полным здоровьем'
  if(f.limit){
    const {stat,op,value}=f.limit
    text+=(f.health==='full'?' и ':' с ')+(stat==='attack'?'атакой ':'запасом здоровья ')+value+(op==='min'?' или больше':' или меньше')
  }
  return text
}
