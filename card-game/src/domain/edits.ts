import {validCreatureFx} from './creatureFx.ts'
import {validMotion} from './fxSettings.ts'
import {validCardExit} from './cardExit.ts'
import {validPlayFx} from './playFx.ts'
import {applyCreatureRecipe} from './effects/creature.ts'
import {supported,recipeText} from './effects/runtime.ts'
import {materialNames,type BodyMaterial,validCombatFx} from './combatFx.ts'
import {validSummon} from './summon.ts'
import {applyRules,validRules,type Rules} from './abilityBuilder.ts'
import {artIds,releaseArt} from './gallery.ts'
import {validCrop,type Crop} from './crop.ts'
import {migrateIdentity} from './legacyIdentity.ts'
import {archetypes,schools,factions,factionNames,rarities,identity,type Identity} from './factions.ts'
import {createCard,definitions,custom,type Builtin,type CardId} from './catalog.ts'
import type {Card,CardProfile} from './cards.ts'

export const portraits=['06','12','02','13','01','08','17'] as const
export type Edit=Partial<Identity>&Pick<CardProfile,'placement'|'reactionFx'|'deathFx'|'playFx'|'cardExit'|'motion'>&{material?:BodyMaterial,summon?:CardProfile['summon'],rules?:Rules,recipe?:Card['recipe'],crop?:Crop,portrait?:Crop,releaseId?:string,durability?:number,template?:Builtin|'blank'|'weapon',name?:string,cost?:number,attack?:number,health?:number,art?:string,color?:CardProfile['color'],gold?:boolean}
export type Edits=Partial<Record<CardId,Edit>>
export function allIds(edits:Edits):CardId[]{
  return Object.keys(edits).filter(custom)
}
export function baseCard(id:CardId,edits:Edits):Card{
  if(!custom(id))return createCard(id)
  const source=edits[id]?.template
  if(source==='weapon')return {kind:'weapon',cardId:id,art:'placeholder',name:'Новое оружие',description:'',cost:2,attack:2,durability:2}
  if(source==='blank')return {kind:'creature',cardId:id,art:'placeholder',name:'Новое существо',description:'',cost:1,attack:1,health:1}
  if(!source||!Object.hasOwn(definitions,source))throw Error('Неизвестный шаблон')
  const card=createCard(source)
  return {...card,cardId:id,token:false,art:card.kind==='creature'?'placeholder':card.art}
}
export function duplicate(id:CardId,edits:Edits):Edit{
  const c=editedCard(id,edits)
  const template=custom(id)?edits[id]!.template:id
  return {template,...(c.recipe?{recipe:JSON.parse(JSON.stringify(c.recipe)) as NonNullable<Card["recipe"]>}:{}),releaseId:edits[id]?.releaseId,
    ...(c.kind==='creature'&&c.material?{material:c.material}:{}),
    ...(c.profile?.motion?{motion:{...c.profile.motion}}:{}),
    ...(c.profile?.cardExit?{cardExit:c.profile.cardExit}:{}),
    ...(c.profile?.playFx?{playFx:c.profile.playFx.map(s=>({...s}))}:{}),
    ...(c.profile?.placement?{placement:{...c.profile.placement}}:{}),
    ...(c.profile?.reactionFx?{reactionFx:{...c.profile.reactionFx}}:{}),
    ...(c.profile?.deathFx?{deathFx:{...c.profile.deathFx}}:{}),
    ...(c.profile?.summon?{summon:{...c.profile.summon}}:{}),...(edits[id]?.rules?{rules:{...edits[id]!.rules}}:{}),name:c.name.slice(0,39).trimEnd()+' · копия',cost:c.cost,
    faction:c.faction,archetype:c.archetype,school:c.school,rarity:c.rarity,gold:c.profile?.gold,color:edits[id]?.color,
    ...(c.kind==='weapon'?{attack:c.attack,durability:c.durability}:c.kind==='creature'?{attack:c.attack,health:c.health}:{})}
}
function object(value:unknown):value is Record<string,unknown>{
  return !!value&&typeof value==='object'&&!Array.isArray(value)
}
function valid(card:Card,key:string,value:unknown){
  switch(key){
    case 'faction':return typeof value==='string'&&(value==='neutral'||Object.hasOwn(factions,value))
    case 'archetype':return typeof value==='string'&&Object.hasOwn(archetypes,value)
    case 'school':return card.kind==='spell'&&typeof value==='string'&&Object.hasOwn(schools,value)
    case 'rarity':return typeof value==='string'&&Object.hasOwn(rarities,value)
    case 'releaseId':return typeof value==='string'&&/^VB2-\d{3}$/.test(value)
    case 'name':return typeof value==='string'&&!!value.trim()&&value.length<=48
    case 'cost':return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=10
    case 'attack':case 'health':case 'durability':return (card.kind==='creature'&&key!=='durability'||card.kind==='weapon'&&key!=='health')&&typeof value==='number'&&Number.isInteger(value)&&value>=(key==='attack'?0:1)&&value<=99
    case 'art':return typeof value==='string'&&artIds.has(value)
    case 'material':return card.kind==='creature'&&typeof value==='string'&&Object.hasOwn(materialNames,value)
    case 'motion':return validMotion(value)
    case 'cardExit':return !card.token&&validCardExit(value)
    case 'playFx':return !card.token&&validPlayFx(value)
    case 'placement':case 'reactionFx':return card.kind==='creature'&&validCreatureFx(key,value)
    case 'strikeFx':case 'deathFx':return card.kind==='creature'&&validCombatFx(key,value)
    case 'summon':return card.kind==='creature'&&!card.token&&validSummon(value)
    case 'recipe':return supported(card,value)
    case 'rules':return validRules(card,value)
    case 'crop':return validCrop(value,true)
    case 'portrait':return card.kind==='creature'&&validCrop(value)
    case 'color':return value==='Бирюзовый'||value==='Багровый'||value==='Фиолетовый'
    case 'gold':return typeof value==='boolean'
    default:return false
  }
}
export function readEdits(text:string):Edits{
  const data:unknown=JSON.parse(text)
  if(!object(data)||(data.version!==1&&data.version!==2)||!object(data.cards))throw Error('Неверный формат каталога')
  for(const [id,patch] of Object.entries(data.cards)){
    if((!custom(id)&&!Object.hasOwn(definitions,id))||!object(patch))throw Error('Неизвестная карта')
    if(custom(id)&&typeof patch.template!=='string')throw Error('Нужен шаблон')
    if('recipe' in patch&&('rules' in patch||data.version===1))throw Error('Несовместимые форматы способностей')
    if(data.version===1&&patch.template==='weapon')throw Error('Оружие требует каталог версии 2')
    if(data.version===1)migrateIdentity(id,patch)
    const base=baseCard(id as CardId,data.cards as Edits)
    for(const [key,value] of Object.entries(patch)){
      if(key==='template'&&custom(id))continue
      if(!valid(base,key,value))throw Error(base.name+' · '+key)
    }
    // V0.7.15 stored outgoing attack sounds. They describe nothing about the body.
    if(Object.hasOwn(patch,'strikeFx')){
      delete patch.strikeFx
      if(!Object.keys(patch).length)delete data.cards[id]
    }
    identity(id,base.kind==='creature'&&!!base.legend,patch)
  }
  owners(data.cards as Edits)
  return data.cards as Edits
}
export function portraitFor(id:CardId,edits:Edits,used:ReadonlyMap<string,CardId>){
  const art=edits[id]?.art??releaseArt(id)??edits[id]?.rules?.spell??(custom(id)?baseCard(id,edits):definitions[id]).art
  return used.has(art)&&used.get(art)!==id?'placeholder':art
}
export function editedCard(id:CardId,edits:Edits,used=owners(edits)):Card{
  const card=baseCard(id,edits)
  const {color,gold,template,crop,portrait,rules,summon,placement,reactionFx,deathFx,playFx,cardExit,motion,...fields}=edits[id]??{}
  const meta=identity(id,card.kind==='creature'&&!!card.legend,fields)
  Object.assign(card,fields,meta)
  if(card.kind==='creature')card.legend=meta.rarity==='legendary'
  if(rules)applyRules(card,rules)
  if(card.recipe){
    if(card.kind==='creature')applyCreatureRecipe(card,card.recipe)
    card.description=recipeText(card.recipe)
  }
  card.art=portraitFor(id,edits,used)
  if(color!==undefined||gold!==undefined||crop||portrait||summon||placement||reactionFx||deathFx||playFx||cardExit||motion)card.profile={color:'Бирюзовый',...card.profile,
    ...(motion?{motion:{...motion}}:{}),
    ...(cardExit?{cardExit}:{}),
    ...(playFx?{playFx:playFx.map(s=>({...s}))}:{}),
    ...(placement?{placement:{...placement}}:{}),
    ...(reactionFx?{reactionFx:{...reactionFx}}:{}),
    ...(deathFx?{deathFx:{...deathFx}}:{}),
    ...(summon?{summon:{...summon}}:{}),...(crop?{crop:{...crop}}:{}),...(portrait?{portrait:{...portrait}}:{}),
    ...(color===undefined?{}:{color,manualColor:true}),...(gold===undefined?{}:{gold})}
  const r=card.kind==='creature'&&card.abilities?.rattle
  if(r&&typeof r==='object'&&r.kind==='summon'&&r.card.cardId){
    const token=editedCard(r.card.cardId as CardId,edits,used)
    if(token.kind==='creature')r.card=token
  }
  return card
}
export function searchCards(edits:Edits,query:string,group:string){
  const q=query.toLowerCase().trim()
  return allIds(edits).filter(id=>{
    const c=baseCard(id,edits)
    if(group==='custom'?!custom(id):group==='changed'?!edits[id]:group!=='all'&&group!==(c.token?'token':c.kind))return false
    if(!q)return true
    const m=identity(id,c.kind==='creature'&&!!c.legend,edits[id]??{})
    return [edits[id]?.name??c.name,id,edits[id]?.releaseId??'',factionNames[m.faction],
      archetypes[m.archetype],c.kind==='spell'?schools[m.school??'none']:'',rarities[m.rarity]].some(v=>v.toLowerCase().includes(q))
  })
}

// Legacy demo art is a placeholder. Only an explicit assignment claims a portrait.
export function owners(edits:Edits){
  const used=new Map<string,CardId>()
  for(const id of Object.keys(edits) as CardId[]){
    const art=edits[id]?.art
    if(!art)continue
    const other=used.get(art)
    if(other)throw Error('Арт '+art+' уже закреплён за '+other+' · конфликт с '+id)
    used.set(art,id)
  }
  // Explicit choices take precedence over release defaults, including old saves.
  for(const id of Object.keys(edits) as CardId[]){
    const art=releaseArt(id)
    if(art&&!edits[id]?.art&&!used.has(art))used.set(art,id)
  }
  return used
}
export function availableArt(edits:Edits,current:CardId){
  const used=owners(edits)
  return [...artIds].filter(id=>!used.has(id)||used.get(id)===current)
}
export function trialSource(id:string,edits:Edits={}){
  return custom(id)&&edits[id]?id:undefined
}
