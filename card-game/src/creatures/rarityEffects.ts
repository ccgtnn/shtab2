import {windPreset} from '../scene/creature/windPreset.ts'
import {parseProfile,restoreProfile,restore,type Settings} from './settings.ts'
import {effects,sections,type Section,type Key} from './sections.ts'

export const stylePages=[...effects,'placement'] as const
export type StylePage=typeof stylePages[number]
export type Tier='normal'|'legend'
export type Styles=Record<Tier,Partial<Record<StylePage,Partial<Settings>>>>
export type Profile=ReturnType<typeof restoreProfile> & {byRarity:Styles}
export function isStylePage(page:Section):page is StylePage{
  return stylePages.some(key=>key===page)
}

// Only appearance belongs to a rarity. The editor owns activation and demo counts.
const shared=new Set<Key>(['taunt','silence','windLeft','bleedRounds',...effects.filter(k=>k!=='taunts')])
export function styleKeys(page:StylePage){
  return sections[page].keys.filter(k=>!shared.has(k))
}
export function writeStyle(styles:Styles,tier:Tier,page:StylePage,patch:Partial<Settings>){
  for(const key of styleKeys(page))if(Object.hasOwn(patch,key)){
    Object.assign(styles[tier][page]??={},{[key]:patch[key]})
  }
}
export function appearance(s:Settings,styles?:Styles,skip?:StylePage){
  if(!styles)return s
  const result={...s}
  const group=styles[s.legend?'legend':'normal']
  for(const page of stylePages)if(page!==skip&&group[page])Object.assign(result,group[page])
  return result
}

export function profileData(raw:string|null,device:'desktop'|'phone'):Profile{
  const stored=parseProfile(raw)
  const data=restoreProfile(stored,device)
  const byRarity:Styles={normal:{},legend:{}}
  if(!stored){
    byRarity.normal.windfury={...windPreset(false)}
    byRarity.legend.windfury={...windPreset(true)}
  }
  if(!stored&&device==='desktop'){
    Object.assign(data.settings,{windfury:true,poison:false})
  }
  for(const tier of ['normal','legend'] as const)for(const page of stylePages){
    const entry=stored?.byRarity?.[tier]?.[page]
    if(!entry||typeof entry!=='object')continue
    const clean=restore(entry,device)
    const patch=Object.fromEntries(styleKeys(page).filter(k=>Object.hasOwn(entry,k)).map(k=>[k,clean[k]]))
    writeStyle(byRarity,tier,page,patch)
  }
  return {...data,byRarity}
}
