import {discoveryCatalog} from '../release/cardPool.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {gallery} from '../shared/gallery.ts'
import {cardText} from '../workshop/cardText.ts'
import {iconFilters} from './filters.ts'

const pool=discoveryCatalog(loadEdits()).sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name,'ru'))
const view=gallery(document.querySelector('#cards')!)
const search=document.querySelector<HTMLInputElement>('#findCard')!
const type=document.querySelector<HTMLSelectElement>('#typeFilter')!
const {faction,cost,rarity}=iconFilters(pool,render)
function render(){
  const query=search.value.trim().toLowerCase()
  const cards=pool.filter(c=>(!faction.value||faction.value===c.faction)&&(!type.value||type.value===c.kind)&&
    (!rarity.value||rarity.value===c.rarity)&&(!cost.value||Number(cost.value)===Math.min(7,c.cost))&&
    (c.name+' '+cardText(c,true)).toLowerCase().includes(query))
  document.querySelector('#found')!.textContent='Карты　'+cards.length+' / '+pool.length
  document.querySelector('#selection')!.textContent=[faction.title,cost.title,rarity.title].filter(Boolean).join(' · ')
  document.querySelector('#cards')!.scrollTop=0
  view.show(cards)
}
search.oninput=type.oninput=render
document.querySelector<HTMLButtonElement>('#clear')!.onclick=()=>{
  search.value=type.value=''
  for(const group of [faction,cost,rarity])group.reset()
  render()
}
render()
