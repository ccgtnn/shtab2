import {ownership} from './ownership.ts'
import {upcoming} from '../domain/upcoming.ts'
import {previews} from './upcoming.ts'
import {discoveryCatalog} from '../release/cardPool.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {gallery} from '../shared/gallery.ts'
import {matchesCard} from '../workshop/cardText.ts'
import {iconFilters} from './filters.ts'

const pool=discoveryCatalog(loadEdits()).sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name,'ru'))
const root=document.querySelector<HTMLElement>('#cards')!
const fullColor=document.querySelector<HTMLInputElement>('#fullColor')!
function colorMode(){root.classList.toggle('color',fullColor.checked)}
fullColor.onchange=colorMode
window.addEventListener('pageshow',colorMode)
const stock=ownership(pool,()=>render(true))
const view=gallery(root,stock.inspect)
const search=document.querySelector<HTMLInputElement>('#findCard')!
const type=document.querySelector<HTMLSelectElement>('#typeFilter')!
const previewFactions=[...new Set(upcoming.map(row=>row[1]))]
const {faction,cost,rarity}=iconFilters([...pool,...previewFactions.map(faction=>({faction}))],render)
function render(preserve=false){
  stock.update(faction.value)
  const query=search.value.trim().toLowerCase()
  const cards=pool.filter(c=>stock.matches(c)&&(!faction.value||faction.value===c.faction)&&(!type.value||type.value===c.kind)&&
    (!rarity.value||rarity.value===c.rarity)&&(!cost.value||Number(cost.value)===Math.min(7,c.cost))&&
    matchesCard(c,query))
  document.querySelector('#found')!.textContent='Карты　'+cards.length+' / '+pool.length
  document.querySelector('#selection')!.textContent=[faction.title,cost.title,rarity.title].filter(Boolean).join(' · ')
  if(!preserve)root.scrollTop=0
  document.querySelectorAll('#cards .upcoming').forEach(el=>el.remove())
  view.show(cards)
  stock.decorate(cards,root)
  const count=stock.previews()?previews(root,faction.value,query,type.value,cost.value,rarity.value):0
  if(count)document.querySelector('#found')!.textContent=(cards.length?'Карты　'+cards.length+' · ':'')+'Предпросмотр　'+count
}
search.oninput=type.oninput=()=>render()
document.querySelector<HTMLButtonElement>('#clear')!.onclick=()=>{
  stock.reset()
  search.value=type.value=''
  for(const group of [faction,cost,rarity])group.reset()
  render()
}
const requested=new URLSearchParams(location.search).get('faction')
const initial=[...document.querySelectorAll<HTMLButtonElement>('#factionFilter button')].find(b=>b.value===requested)
if(initial)initial.click()
else render()
void stock.load()
