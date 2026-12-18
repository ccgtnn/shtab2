import {cards,blocks,prototypeFor} from './release.ts'
import type {Edit} from '../domain/edits.ts'
import './release.css'

export function releaseView(el:(id:string)=>HTMLElement,insert:(patch:Edit)=>void){
  const creation=el('creation') as HTMLDialogElement
  const dialog=el('release') as HTMLDialogElement
  const search=el('releaseSearch') as HTMLInputElement
  const group=el('releaseGroup') as HTMLSelectElement
  const ready=el('releaseReady') as HTMLInputElement
  const list=el('releaseList')
  const prototypes=new Map(cards.map(c=>[c.id,prototypeFor(c)]))
  for(const name of new Set(cards.map(c=>c.faction)))group.add(new Option(name,name))
  function render(){
    const q=search.value.trim().toLowerCase()
    const found=cards.filter(c=>(!group.value||group.value===c.faction)&&(!ready.checked||prototypes.get(c.id))&&
      [c.id,c.name,c.archetype,c.type,c.text,c.rarity,c.faction].some(s=>s.toLowerCase().includes(q)))
    el('releaseCount').textContent=found.length+' / '+cards.length
    list.replaceChildren(...found.map(c=>{
      const edit=prototypes.get(c.id)
      const item=document.createElement('article')
      const meta=document.createElement('span')
      meta.textContent=[c.id,c.faction,c.archetype===c.faction?'':c.archetype,c.rarity].filter(Boolean).join(' · ')
      const title=document.createElement('h3')
      title.textContent=c.name
      const stats=document.createElement('strong')
      stats.textContent=[c.type,'Мана '+c.cost,c.stats].filter(Boolean).join(' · ')
      const effect=document.createElement('p')
      effect.textContent=c.text
      item.append(meta,title,stats,effect)
      if(edit){
        const add=document.createElement('button')
        add.textContent='Создать копию'
        add.onclick=()=>{dialog.close();insert({...edit,rules:{...edit.rules}})}
        item.append(add)
      }else{
        const missing=document.createElement('span')
        missing.textContent='Нужно добавить · '+c.needs.map(k=>blocks[k as keyof typeof blocks]).join(', ')
        item.append(missing)
      }
      return item
    }))
    if(!found.length)list.textContent='Нет совпадений. Измени запрос или фильтры.'
    list.scrollTop=0
  }
  search.oninput=group.onchange=ready.onchange=render
  el('openRelease').onclick=()=>{
    creation.close()
    render()
    dialog.showModal()
  }
  el('closeRelease').onclick=()=>dialog.close()
}
