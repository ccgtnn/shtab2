import {sigils} from '../shared/sigils.ts'
import {factionNames,rarities,tint,type Faction,type Rarity} from '../domain/factions.ts'

const gems:Record<Rarity,[string,string]>={
  common:['#c9d7df','16,2 28,9 28,23 16,30 4,23 4,9'],
  rare:['#49adff','16,0 29,16 16,32 3,16'],
  epic:['#bd60ff','10,1 22,1 29,10 27,23 16,31 5,23 3,10'],
  legendary:['#ffab38','1,6 10,11 16,0 22,11 31,6 26,23 16,31 6,23']
}
function gem(id:Rarity){
  const [color,points]=gems[id]
  const vertices=points.split(' ')
  const facets=vertices.map((v,i)=>`<polygon points="${v} ${vertices[(i+1)%vertices.length]} 16,16" opacity=".32" fill="${i<vertices.length/2?'black':'white'}"/>`)
  return `<svg viewBox="-2 -2 36 36" aria-hidden="true" fill="${color}">
    <polygon points="${points}" stroke="${color}" stroke-width="2"/>
    ${facets.join('')}<polygon points="${points}" transform="translate(8 8) scale(.5)" stroke="white" stroke-opacity=".6"/>
  </svg>`
}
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
  for(const id of Object.keys(rarities) as Rarity[])rarity.add(id,rarities[id],gem(id))
  return {faction,cost,rarity}
}
