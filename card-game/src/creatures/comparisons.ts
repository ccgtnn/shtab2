import {effectSamples} from './effectSamples.ts'
import {choices,frames,styles,legends,classic,shields,knights,finishes,chains,type Settings} from './settings.ts'

export function compareRarity(s:Settings){
  const variants=[{s:{...s,legend:false},label:'Обычное'}]
  for(const legendStyle of Object.keys(legends) as Settings['legendStyle'][]){
    variants.push({s:{...s,legend:true,legendStyle},label:legends[legendStyle]})
  }
  return variants
}

export function compareTaunts(s:Settings){
  const taunt:Settings['taunt']=s.taunt==='none'?'active':s.taunt
  return (Object.keys(classic) as Settings['tauntStyle'][]).flatMap(tauntStyle=>
    [false,true].map(legend=>({
      s:{...s,taunt,legend,tauntStyle},
      label:tauntStyle+' · '+shields[tauntStyle]+(legend?' ✦':'')
    })))
}

export function compareKnights(s:Settings){
  const taunt:Settings['taunt']=s.taunt==='none'?'active':s.taunt
  return (Object.keys(knights) as (keyof typeof knights)[]).map(tauntStyle=>({
    s:{...s,taunt,tauntStyle},label:tauntStyle+' · '+knights[tauntStyle]
  }))
}

export function compareFinishes(s:Settings){
  return (Object.keys(finishes) as Settings['finish'][]).map((finish,i)=>({
    s:{...s,taunt:'active' as const,finish},label:(i+1)+' · '+finishes[finish]
  }))
}

export function compareSilence(s:Settings){
  return (Object.keys(chains) as (keyof typeof chains)[]).flatMap(silence=>
    (['none','active'] as const).map(taunt=>({
      s:{...s,silence,taunt},label:silence+' · '+chains[silence]+(taunt==='active'?' · щит':'')
    })))
}

type Variant={s:Settings,label:string}
type Category={title:string,keys:(keyof Settings)[],build:(s:Settings)=>Variant[],shield?:boolean}
export function compareEffects(s:Settings):Variant[]{
  const clear={...s,divine:false,freeze:false,barrier:false,bleed:false}
  return [
    {label:'Божественный щит',s:{...clear,divine:true}},
    {label:'Неуязвимость',s:{...clear,barrier:true}},
    {label:'Заморозка',s:{...clear,freeze:true}},
    {label:'Кровотечение',s:{...clear,bleed:true}},
    {label:'Щит и лёд',s:{...clear,divine:true,freeze:true}},
    {label:'Капля и лёд',s:{...clear,bleed:true,freeze:true}}
  ]
}
function markSamples(key:'lifestealStyle'|'poisonStyle'|'rattleStyle'|'rebirthStyle'){
  return (s:Settings)=>Object.entries(choices[key]).map(([id,title])=>({
    s:{...s,[key]:id},label:id+' · '+title}))
}
const registry={
  placement:{title:'При размещении',keys:['placementStyle'],build:s=>
    (Object.keys(choices.placementStyle) as Settings['placementStyle'][]).map(placementStyle=>({s:{...s,placementStyle},label:placementStyle+' · '+choices.placementStyle[placementStyle]}))},
  combat:{title:'Стили удара',keys:['hitStyle'],build:s=>s.reaction==='lethal'?
    (['A','B','C'] as const).map(deathStyle=>({s:{...s,deathStyle},label:choices.deathStyle[deathStyle]})):
    (['A','B','C'] as const).map(hitStyle=>({s:{...s,hitStyle},label:choices.hitStyle[hitStyle]}))},
  targets:{title:'Цели атаки и заклинаний',keys:['state'],build:s=>
    (['target','harmful','beneficial'] as const).map(state=>({s:{...s,state},label:choices.state[state]}))},
  sleep:{title:'Полёт Zzz',keys:['sleepPath','state'],build:s=>
    (['A','B','C'] as const).map(sleepPath=>({
      s:{...s,state:s.state==='spent'?'spent':'tired',sleepPath},label:sleepPath+' · '+choices.sleepPath[sleepPath]}))},
  turn:{title:'Ход и атака',keys:['state'],build:s=>
    (['normal','tired','spent','ready','chosen','target'] as const).map(state=>({
      s:{...s,state},label:choices.state[state]}))},
  windfury:{title:'Неистовство ветра',keys:['windStyle'],build:s=>
    (['A','B','C'] as const).map(windStyle=>({s:{...s,windStyle},label:windStyle+' · '+choices.windStyle[windStyle]}))},
  aura:{title:'Аура',keys:['auraStyle'],build:s=>Object.entries(choices.auraStyle).map(([key,title])=>({
    s:{...s,silence:'off',auraStyle:key as Settings['auraStyle']},label:key+' · '+title}))},
  poisonFx:{title:'Яд · срабатывание',keys:['poisonEffect'],build:s=>
    (['A','B','C'] as const).map(poisonEffect=>({s:{...s,poisonEffect},label:poisonEffect+' · '+choices.poisonEffect[poisonEffect]}))},
  poison:{title:'Яд · оправа',keys:['poisonStyle'],build:markSamples('poisonStyle')},
  rattle:{title:'Предсмертный хрип',keys:['rattleStyle'],build:markSamples('rattleStyle')},
  lifesteal:{title:'Похищение жизни',keys:['lifestealStyle'],build:markSamples('lifestealStyle')},
  rebirth:{title:'Перерождение',keys:['rebirthStyle'],build:markSamples('rebirthStyle')},
  cloak:{title:'Маскировка',keys:['cloakStyle'],build:s=>Object.entries(choices.cloakStyle).map(([key,title])=>({
    s:{...s,cloakStyle:key as Settings['cloakStyle']},label:key+' · '+title}))},
  bleed:{title:'Капля крови',keys:['bleed','bleedStyle','dropMotion'],build:s=>effectSamples(s,'bleed')},
  divine:{title:'Божественный щит',keys:['divine','divineStyle','divineMotion'],build:s=>effectSamples(s,'divine')},
  freeze:{title:'Заморозка',keys:['freeze','freezePower','freezeSpeed'],build:s=>effectSamples(s,'freeze')},
  barrier:{title:'Неуязвимость',keys:['barrier','barrierPower','barrierSpeed'],build:s=>effectSamples(s,'barrier')},
  effects:{title:'Сочетания',keys:['divine','barrier','freeze','bleed'],build:compareEffects},
  frames:{title:'Рамки',keys:['frame'],build:s=>Object.entries(frames).map(([id,label])=>({
    s:{...s,frame:id as Settings['frame']},label:id+' · '+label}))},
  stats:{title:'Медальоны',keys:['style'],build:s=>Object.entries(styles).map(([id,label])=>({
    s:{...s,style:id as Settings['style']},label:id+' · '+label}))},
  rarity:{title:'Редкость',keys:['legend','legendStyle'],build:compareRarity},
  taunts:{title:'Провокация',keys:['tauntStyle','legend'],build:compareTaunts,shield:true},
  knights:{title:'Формы щитов',keys:['tauntStyle'],build:compareKnights,shield:true},
  finishes:{title:'Фактуры',keys:['finish'],build:compareFinishes,shield:true},
  silence:{title:'Безмолвие',keys:['silence'],build:compareSilence},
} satisfies Record<string,Category>
export type CategoryId=keyof typeof registry
export const categories:Record<CategoryId,Category>=registry
export type Mode='game'|'large'|'compare'|'field'

export function comparison(id:CategoryId,s:Settings,wide:boolean){
  const entry=categories[id]
  const variants=entry.build(entry.shield?{...s,taunt:'active',silence:'off'}:s)
  if(!wide&&['bleed','divine','freeze','barrier'].includes(id)){
    return [variants[0],variants[3],variants[1],variants[4],variants[2],variants[5]]
  }
  if(wide&&id==='taunts')variants.sort((a,b)=>Number(a.s.legend)-Number(b.s.legend))
  if(wide&&id==='silence')variants.sort((a,b)=>Number(a.s.taunt!=='none')-Number(b.s.taunt!=='none'))
  return variants
}

export function selection(id:CategoryId,s:Settings):Partial<Settings>{
  if(id==='combat'&&s.reaction==='lethal')return {deathStyle:s.deathStyle}
  const keys=categories[id].keys
  return Object.fromEntries(keys.filter(k=>k!=='legendStyle'||s.legend).map(k=>[k,s[k]]))
}
