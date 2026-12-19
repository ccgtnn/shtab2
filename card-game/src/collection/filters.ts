import {factionNames,rarities,tint,type Faction,type Rarity} from '../domain/factions.ts'

// Silhouettes stay distinct even when faction colours are hard to tell apart.
const sigils:Record<Faction,string>={
  neutral:'M16 0 19 12 30 5 21 15 32 16 21 18 28 28 18 21 16 32 14 21 4 28 11 18 0 16 11 14 2 5 13 12Z M16 10 12 16 16 22 20 16Z',
  arcanum:'M16 1 20 8 16 6 12 8Z M1 16Q16 0 31 16Q16 32 1 16 M5 16Q16 5 27 16Q16 27 5 16 M16 9 21 16 16 23 11 16Z M16 31 12 24 16 26 20 24Z',
  legions:'M3 14Q3 2 16 2T29 14L18 10 16 15 14 10Z M5 15 13 14 14 18 9 18 13 22 13 30 5 24Z M27 15 19 14 18 18 23 18 19 22 19 30 27 24Z M16 16 18 19 16 28 14 19Z',
  college:'M15 0H17V6L22 3V6L17 10V14L22 11 23 5 26 6 25 10 30 7 31 9 26 12 30 14 28 16 23 14 18 16 23 18 28 16 30 18 26 20 31 23 30 25 25 22 26 26 23 27 22 21 17 18V22L22 26V29L17 26V32H15V26L10 29V26L15 22V18L10 21 9 27 6 26 7 22 2 25 1 23 6 20 2 18 4 16 9 18 14 16 9 14 4 16 2 14 6 12 1 9 2 7 7 10 6 6 9 5 10 11 15 14V10L10 6V3L15 6Z',
  sun:'M16 0 20 9 30 6 24 16 30 26 20 23 16 32 12 23 2 26 8 16 2 6 12 9Z M16 9a7 7 0 1 0 .1 0 M16 11a5 5 0 1 0 .1 0',
  cult:'M26 4A15 15 0 1 0 30 23Q5 26 26 4 M23 8 25 14 31 16 25 18 23 24 21 18 15 16 21 14Z',
  growth:'M4 26Q0 6 30 2Q28 31 8 27L24 9 3 30Z',
  depths:'M16 0Q-8 30 16 31Q40 30 16 0 M8 18Q10 27 20 27Q6 31 8 18',
  mirage:'M1 7Q16 15 31 7L27 21 19 25 16 21 13 25 5 21Z M6 13 14 17 9 18Z M26 13 18 17 23 18Z',
  flawless:'M16 1 29 8 25 23 16 31 7 23 3 8Z M16 6 8 10 11 21 16 25 21 21 24 10Z M16 9 20 15 16 22 12 15Z'
}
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
