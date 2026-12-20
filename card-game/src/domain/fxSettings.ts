import type {Card,CardProfile} from './cards.ts'

export const deckModes={fly:'Вылет справа',arc:'Высокая дуга',off:'Мгновенно'}
export const timings={
  liftMs:['Подъём',100,1200,360],
  holdMs:['Показ карты',0,1500,300],
  leaveMs:['Уход карты',150,1600,550],
  summonMs:['Призыв',400,2000,900],
  deckMs:['Полёт',400,2000,950]
} as const
export type Timing=keyof typeof timings
export type MotionSettings=Partial<Record<Timing,number>>&{deckMode?:keyof typeof deckModes}
export type Defaults=Pick<CardProfile,'placement'|'reactionFx'|'summon'|'deathFx'|'cardExit'|'playFx'|'motion'>
export function validMotion(v:unknown){
  if(!v||typeof v!=='object'||Array.isArray(v))return false
  return Object.entries(v).every(([key,value])=>{
    if(key==='deckMode')return typeof value==='string'&&Object.hasOwn(deckModes,value)
    if(!Object.hasOwn(timings,key))return false
    const [,min,max]=timings[key as Timing]
    return Number.isInteger(value)&&value>=min&&value<=max
  })
}
export function withDefaults(card:Card,defaults:Defaults):Card{
  const p=card.profile
  const motion={liftMs:360,holdMs:300,leaveMs:550,deckMs:950,...defaults.motion,...p?.motion}
  const profile:CardProfile={color:'Бирюзовый',...p,motion}
  if(!card.token){
    profile.cardExit=p?.cardExit??defaults.cardExit
    profile.playFx=p?.playFx??defaults.playFx
    if(card.kind==='creature')profile.summon=p?.summon?{...defaults.summon,...p.summon}:defaults.summon
  }
  if(card.kind==='creature'){
    if(p?.reactionFx||defaults.reactionFx)profile.reactionFx={...defaults.reactionFx,...p?.reactionFx}
    if(p?.placement||defaults.placement)profile.placement={...defaults.placement,...p?.placement}
  }
  if(card.kind==='creature')profile.deathFx=p?.deathFx?{...defaults.deathFx,...p.deathFx}:defaults.deathFx
  return {...card,profile}
}
