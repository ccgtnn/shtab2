import {discoveryCatalog} from '../release/cardPool.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {gallery} from '../shared/gallery.ts'
import {cardText} from '../workshop/cardText.ts'
import {factionNames,rarities} from '../domain/factions.ts'

const pool=discoveryCatalog(loadEdits()).sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name,'ru'))
const view=gallery(document.querySelector('#cards')!)
const select=(id:string)=>document.querySelector<HTMLSelectElement>('#'+id+'Filter')!
const search=document.querySelector<HTMLInputElement>('#findCard')!
const faction=select('faction'),type=select('type'),cost=select('cost'),rarity=select('rarity')
for(const [id,title] of Object.entries(factionNames))if(pool.some(c=>c.faction===id))faction.add(new Option(title,id))
for(const [id,title] of Object.entries(rarities))rarity.add(new Option(title,id))
for(let i=0;i<=7;i++)cost.add(new Option(i===7?'7+':String(i),String(i)))
function render(){
  const query=search.value.trim().toLowerCase()
  const cards=pool.filter(c=>(!faction.value||faction.value===c.faction)&&(!type.value||type.value===c.kind)&&
    (!rarity.value||rarity.value===c.rarity)&&(!cost.value||Number(cost.value)===Math.min(7,c.cost))&&
    (c.name+' '+cardText(c,true)).toLowerCase().includes(query))
  document.querySelector('#found')!.textContent='Карты　'+cards.length+' / '+pool.length
  document.querySelector('#cards')!.scrollTop=0
  view.show(cards)
}
const fields=[search,type,faction,cost,rarity]
for(const field of fields)field.oninput=render
document.querySelector<HTMLButtonElement>('#clear')!.onclick=()=>{for(const f of fields)f.value='';render()}
render()
