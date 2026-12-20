import {upcoming} from '../domain/upcoming.ts'
import {previews} from './upcoming.ts'
import {discoveryCatalog} from '../release/cardPool.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {gallery} from '../shared/gallery.ts'
import {cardText} from '../workshop/cardText.ts'
import {iconFilters} from './filters.ts'

const pool=discoveryCatalog(loadEdits()).sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name,'ru'))
const view=gallery(document.querySelector('#cards')!)
const search=document.querySelector<HTMLInputElement>('#findCard')!
const type=document.querySelector<HTMLSelectElement>('#typeFilter')!
const previewFactions=[...new Set(upcoming.map(row=>row[1]))]
const {faction,cost,rarity}=iconFilters([...pool,...previewFactions.map(faction=>({faction}))],render)
function render(){
  const query=search.value.trim().toLowerCase()
  const cards=pool.filter(c=>(!faction.value||faction.value===c.faction)&&(!type.value||type.value===c.kind)&&
    (!rarity.value||rarity.value===c.rarity)&&(!cost.value||Number(cost.value)===Math.min(7,c.cost))&&
    (c.name+' '+cardText(c,true)).toLowerCase().includes(query))
  document.querySelector('#found')!.textContent='Карты　'+cards.length+' / '+pool.length
  document.querySelector('#selection')!.textContent=[faction.title,cost.title,rarity.title].filter(Boolean).join(' · ')
  document.querySelector('#cards')!.scrollTop=0
  document.querySelectorAll('#cards .upcoming').forEach(el=>el.remove())
  view.show(cards)
  const count=previews(document.querySelector('#cards')!,faction.value,query,type.value,cost.value,rarity.value)
  if(count)document.querySelector('#found')!.textContent=(cards.length?'Карты　'+cards.length+' · ':'')+'Предпросмотр　'+count
}
search.oninput=type.oninput=render
document.querySelector<HTMLButtonElement>('#clear')!.onclick=()=>{
  search.value=type.value=''
  for(const group of [faction,cost,rarity])group.reset()
  render()
}
const requested=new URLSearchParams(location.search).get('faction')
const initial=[...document.querySelectorAll<HTMLButtonElement>('#factionFilter button')].find(b=>b.value===requested)
if(initial)initial.click()
else render()
