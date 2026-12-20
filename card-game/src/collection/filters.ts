import {sigils,gemIcon} from '../shared/cardSymbols.ts'
import {factionNames,rarities,tint,type Faction,type Rarity} from '../domain/factions.ts'

function group(id:string,render:()=>void){
  const root=document.getElementById(id+'Filter')!
  let active:HTMLButtonElement|undefined
  function reset(){
    active?.setAttribute('aria-pressed','false')
    active=undefined
  }
  return {
    reset,
    get value(){return active?.value??''},
    get title(){return active?.title??''},
    add(value:string,label:string,icon:string,color?:string){
      const button=document.createElement('button')
      button.value=value
      button.title=label
      button.setAttribute('aria-label',label)
      button.setAttribute('aria-pressed','false')
      button.innerHTML=icon
      if(color)button.style.setProperty('--tone',color)
      button.onclick=()=>{
        const toggleOff=active===button
        reset()
        if(!toggleOff){
          active=button
          button.setAttribute('aria-pressed','true')
        }
        render()
      }
      root.append(button)
    }
  }
}
export function iconFilters(pool:readonly {faction?:Faction}[],render:()=>void){
  const faction=group('faction',render),cost=group('cost',render),rarity=group('rarity',render)
  for(const id of Object.keys(factionNames) as Faction[]){
    if(!pool.some(c=>c.faction===id))continue
    faction.add(id,factionNames[id],`<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${sigils[id]}"/></svg>`,tint({faction:id}))
  }
  for(let i=0;i<=7;i++){
    const label=i===7?'7+':String(i)
    cost.add(String(i),'Мана '+label,label)
  }
  for(const id of Object.keys(rarities) as Rarity[])rarity.add(id,rarities[id],gemIcon(id))
  return {faction,cost,rarity}
}
