import type {Faction} from './factions.ts'

// Original art tags and v1 JSON share the same class IDs.
export const legacyHomes={
  warrior:'legions',paladin:'sun',mage:'college',priest:'arcanum',
  hunter:'flawless',engineer:'flawless',rogue:'mirage',demonHunter:'mirage',
  shaman:'depths',druid:'growth',warlock:'cult',deathKnight:'cult'
} as const satisfies Record<string,Faction>
const groups={
  protectorate:['warrior','paladin'],choir:['mage','priest'],flawless:['hunter','engineer'],
  captains:['rogue','demonHunter'],growth:['shaman','druid'],void:['warlock','deathKnight'],neutral:[]
} as const
const shared={
  protectorate:'legions',choir:'college',flawless:'flawless',captains:'mirage',
  growth:'growth',void:'cult',neutral:'neutral'
} as const satisfies Record<keyof typeof groups,Faction>
const original=new Map<string,keyof typeof groups>([
  ['eyra','choir'],['conductor','choir'],['silence','growth'],['sporeResonator','growth'],
  ['packLeader','flawless'],['shellback','flawless'],['riftPredator','flawless'],['riftCub','flawless'],
  ['voidShard','void'],['ombrax','void'],['risenScout','void']
])
export function migrateIdentity(id:string,patch:Record<string,unknown>){
  if(!('job' in patch)&&!('faction' in patch))return
  const faction='faction' in patch?patch.faction:original.get(id)??'neutral'
  if(typeof faction!=='string'||!Object.hasOwn(groups,faction))throw Error('Неизвестная фракция')
  const jobs:readonly (keyof typeof legacyHomes)[]=groups[faction as keyof typeof groups]
  const job='job' in patch?patch.job:'shared'
  if(job!=='shared'&&!jobs.some(k=>k===job))throw Error('Класс не принадлежит фракции')
  patch.faction=job==='shared'?shared[faction as keyof typeof groups]:legacyHomes[job as keyof typeof legacyHomes]
  delete patch.job
}
