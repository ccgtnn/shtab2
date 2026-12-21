import {upcoming} from '../upcoming.ts'
import {graveText,validGrave,type GraveFilter} from './graveyard.ts'
import {keywords,tribes} from '../abilityBuilder.ts'
import type {Creature,Tribe} from '../cards.ts'
import {illustrations} from '../gallery.ts'
import type {Filter} from './model.ts'
import {conditionText} from './filters.ts'

type Trait=keyof typeof keywords
type Stats={attack:number,health:number}
export type Token=Stats&{name:string,art:string,cost:number,tribe?:Tribe,keywords:Trait[]}
export type Grant={side:'ally'|'enemy',op:'min'|'max',hp:number,keyword:Trait}
export type Creation={action:'create',amount:number,zone:'board'|'hand'}&(
  {target:'free',token:Token,grant?:Grant,beforeBuff?:number,emptyDraw?:number}|{target:'free',grave:GraveFilter,stats?:Stats}|{target:'chosenUnit',filter?:Filter,stats?:Stats})
export const tokenArt:Record<string,string>={
  ...Object.fromEntries(illustrations.filter(x=>x[2]==='minion').map(x=>[x[0],x[3]])),
  ...Object.fromEntries(upcoming.filter(x=>x[2]==='token').map(([art,,,name,,stats])=>[art,name+' · '+stats]))
}
export const templates:Record<string,Token>={
  spiketail:{name:'Шипохвост',art:'vb2-flawless-23',cost:1,attack:1,health:1,tribe:'beast',keywords:[]},
  predator:{name:'Зверь',art:'vb2-flawless-24',cost:1,attack:1,health:2,tribe:'beast',keywords:[]},
  cub:{name:'Детёныш',art:'vb2-flawless-25',cost:2,attack:2,health:2,tribe:'beast',keywords:[]},
  guardian:{name:'Зверь',art:'vb2-flawless-26',cost:2,attack:2,health:3,tribe:'beast',keywords:['taunt']},
  tentacle:{name:'Щупальце Бездны',art:'vb2-cult-23',cost:1,attack:1,health:1,tribe:'tentacle',keywords:[]},
  cobra:{name:'Ядовитая кобра',art:'vb2-mirage-24',cost:1,attack:1,health:2,keywords:['poison','cloak']},
  spore:{name:'Спора',art:'vb2-growth-23',cost:0,attack:1,health:1,tribe:'spore',keywords:[]},
  soldier:{name:'Солдат Империи',art:'vb2-sun-23',cost:1,attack:1,health:1,tribe:'soldier',keywords:[]},
  recruit:{name:'Новобранец',art:'02',cost:1,attack:1,health:1,keywords:[]},
  pirate:{name:'Пират Гончих',art:'06',cost:1,attack:1,health:1,keywords:['rush']},
  robot:{name:'Робот',art:'vb2-robot',cost:2,attack:2,health:2,keywords:[]}
}
export function newCreation():Creation{
  return {action:'create',amount:1,target:'free',zone:'board',token:{...templates.recruit,keywords:[]}}
}
type Row=Record<string,unknown>
const row=(x:unknown):x is Row=>!!x&&typeof x==='object'&&!Array.isArray(x)
const only=(v:Row,keys:string[])=>Object.keys(v).every(k=>keys.includes(k))
const number=(x:unknown,min=1,max=99)=>typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max
const stats=(v:Row)=>number(v.attack,0)&&number(v.health)
const trait=(x:unknown)=>typeof x==='string'&&Object.hasOwn(keywords,x)
export function validCreation(s:Row){
  if(!number(s.amount,1,7)||s.zone!=='board'&&s.zone!=='hand')return false
  const base=['action','amount','zone','target']
  const grave=s.target==='free'&&'grave' in s
  if(grave||s.target==='chosenUnit')return only(s,[...base,grave?'grave':'filter','stats'])&&(!grave||validGrave(s.grave))&&
    (!('stats' in s)||row(s.stats)&&only(s.stats,['attack','health'])&&stats(s.stats))
  if('emptyDraw' in s&&(s.zone!=='board'||!number(s.emptyDraw,1,10)))return false
  if('beforeBuff' in s&&(s.zone!=='board'||!number(s.beforeBuff)))return false
  const t=s.token
  if(s.target!=='free'||!only(s,[...base,'token','grant','beforeBuff','emptyDraw'])||!row(t)||!stats(t)||!number(t.cost,0,10)||
    !only(t,['name','art','cost','attack','health','tribe','keywords'])||
    typeof t.name!=='string'||!t.name.trim()||t.name.length>40||typeof t.art!=='string'||!Object.hasOwn(tokenArt,t.art)||
    'tribe' in t&&(typeof t.tribe!=='string'||!Object.hasOwn(tribes,t.tribe))||
    !Array.isArray(t.keywords)||!t.keywords.every(trait)||new Set(t.keywords).size!==t.keywords.length||
    t.keywords.includes('charge')&&t.keywords.includes('rush'))return false
  const g=s.grant
  return !('grant' in s)||row(g)&&only(g,['side','op','hp','keyword'])&&
    (g.side==='ally'||g.side==='enemy')&&(g.op==='min'||g.op==='max')&&number(g.hp)&&trait(g.keyword)
}
export function tokenCard(t:Token,extra?:Trait):Creature{
  const abilities:Partial<Record<Trait,boolean>>={}
  for(const key of t.keywords)abilities[key]=true
  if(extra){
    if(extra==='charge')delete abilities.rush
    if(extra==='rush')delete abilities.charge
    abilities[extra]=true
  }
  const {name,art,attack,health,cost,tribe}=t
  return {kind:'creature',token:true,name,art,attack,health,cost,tribe,abilities,description:''}
}
export function creationText(s:Creation){
  const verb=s.zone==='board'?'призовите':'добавьте в руку'
  const copies=s.amount===1?'копию':s.amount<5?s.amount+' копии':s.amount+' копий'
  if(!('token' in s)){
    const source='grave' in s?graveText(s.grave):'выбранного существа'+(s.filter?' ('+conditionText(s.filter)+')':'')
    return verb+' '+copies+' '+source+(s.stats?' с характеристиками '+s.stats.attack+'/'+s.stats.health:'')
  }
  const prefix=(s.beforeBuff?'дайте всем вашим существам +'+s.beforeBuff+'/+'+s.beforeBuff+', затем ':'')+verb+' '+(s.amount>1?s.amount+' × ':'')
  const t=s.token,g=s.grant
  const tags=[t.tribe&&tribes[t.tribe],...t.keywords.map(k=>keywords[k])].filter(Boolean)
  return prefix+'«'+t.name+'» '+t.attack+'/'+t.health+(tags.length?' ('+tags.join(', ')+')':'')+
    (s.emptyDraw?'. Если до призыва на вашей стороне не было существ, возьмите '+(s.emptyDraw===1?'карту':s.emptyDraw+' карт'):'')+
    (s.zone==='hand'?' за '+t.cost+' ед. маны':'')+
    (g?'. Если у '+(g.side==='enemy'?'вражеского':'вашего')+' героя '+g.hp+' ОЗ или '+(g.op==='max'?'меньше':'больше')+
      ', '+(s.amount===1?'это существо получает':'эти существа получают')+' «'+keywords[g.keyword]+'»':'')
}
