import {activeExtras,second} from '../release/second.ts'
import {upcoming,previewTypes} from '../domain/upcoming.ts'
import {archetypes} from '../domain/factions.ts'
import {artPath} from '../domain/gallery.ts'

import {reinforcements} from '../domain/reinforcements.ts'
import {reinforcementEdits} from '../release/reinforcements.ts'

const pending=reinforcements.filter(c=>!reinforcementEdits[c.id])
const additions=pending.map(c=>[c.art,c.faction,c.kind,c.name,c.cost,c.stats,c.text,c.rarity==='legendary',c.archetype] as const)
const detail=document.createElement('dialog')
detail.className='card-detail preview-detail'
document.body.append(detail)
detail.onclick=e=>{if(e.target===detail)detail.close()}

export function previews(root:HTMLElement,faction:string,query:string,type:string,cost:string,rarity:string){
  const set=[...(type==='r1'?[]:upcoming),...additions].filter(row=>!second.active.has(row[0])&&(!faction||row[1]===faction))
  if(!set.length)return {count:0,extras:0}
  const rows=set.filter(([art, ,kind,name,mana,,rules,legend,path])=>
    (!type||type==='r1'||type===(kind==='minion'?'creature':kind))&&
    (!cost||mana!==null&&Number(cost)===Math.min(mana,7))&&
    (!rarity||(art.startsWith('vb2-r1-')?pending.find(c=>c.art===art)?.rarity===rarity:rarity==='legendary'&&legend))&&
    [name,rules,archetypes[path],previewTypes[kind]].join(' ').toLowerCase().includes(query))
  if(rows.length&&!root.childElementCount)root.replaceChildren()
  for(const [id,,kind,name,mana,stats,rules,legend,path] of rows){
    const tile=document.createElement('button')
    tile.className='upcoming'
    const img=new Image()
    img.alt=''
    img.loading='lazy'
    img.src=import.meta.env.BASE_URL+'art/'+artPath(id)
    const title=document.createElement('strong')
    title.textContent=(legend?'★ ':'')+name
    const label=document.createElement('span')
    label.textContent=[mana===null?'':'Мана '+mana,previewTypes[kind],stats].filter(Boolean).join(' · ')
    const badge=document.createElement('small')
    badge.textContent=activeExtras.has(id)?'В игре':'Предпросмотр'
    tile.append(img,title,label,badge)
    tile.onclick=()=>{
      detail.innerHTML='<button aria-label="Закрыть">×</button><img alt=""><h2></h2><div></div><p></p>'
      detail.querySelector('button')!.onclick=()=>detail.close()
      detail.querySelector('img')!.src=import.meta.env.BASE_URL+'art/'+artPath(id,'large')
      detail.querySelector('h2')!.textContent=title.textContent
      detail.querySelector('div')!.textContent=archetypes[path]+' · '+label.textContent
      detail.querySelector('p')!.textContent=rules
      detail.showModal()
    }
    root.append(tile)
  }
  const extras=rows.filter(([art])=>activeExtras.has(art)).length
  return {count:rows.length-extras,extras}
}
