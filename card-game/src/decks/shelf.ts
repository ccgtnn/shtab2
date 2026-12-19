import type {Card} from '../domain/cards.ts'
import {checkDeck,deckSize,type Home} from '../domain/deckBuilder.ts'
import {factions} from '../domain/factions.ts'
import {artPath} from '../domain/gallery.ts'
import {drawHero} from '../heroes/render.ts'
import type {DuelDeck} from '../release/duelDecks.ts'
import {back} from '../shared/cardBack.ts'
import {backs,frames,deckLook,saveLook,heroFrame,type DeckLook} from '../shared/deckLook.ts'
import {readDecks} from '../shared/deckStore.ts'
import {cropFace,heroFace} from '../shared/heroFace.ts'
import {mobileAppearance} from '../workshop/appearance.ts'
import {load} from '../workshop/cardArt.ts'

type Entry={id:string,name:string,faction:Home,total:number,status:string}
const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
function el<K extends keyof HTMLElementTagNameMap>(tag:K,text=''){
  const node=document.createElement(tag)
  node.textContent=text
  return node
}

export function shelf(pool:Card[],presets:DuelDeck[]){
  const dialog=get<HTMLDialogElement>('decorate')
  const style=mobileAppearance().hero
  const portraits=new Map<Home,Promise<HTMLCanvasElement|HTMLImageElement>>()
  function preview(home:Home,look:DeckLook){
    const canvas=el('canvas')
    canvas.width=640;canvas.height=352
    canvas.setAttribute('aria-hidden','true')
    const c=canvas.getContext('2d')!
    c.save()
    c.translate(434,166)
    c.rotate(.135)
    for(let i=4;i>0;i--){
      c.beginPath()
      c.roundRect(-96+i*6,-137+i*7,193,274,16)
      c.fillStyle='#19152c';c.fill()
      c.lineWidth=3;c.strokeStyle='#bb9667';c.stroke()
    }
    back(c,193,274,look.back)
    c.restore()
    const face=heroFace({seat:0,faction:home},0)
    if(!portraits.has(home))portraits.set(home,load(artPath(face)).then(img=>cropFace(img,face)))
    portraits.get(home)!.then(image=>{
      c.translate(204,188)
      drawHero(c,image,{...style,...heroFrame(look.frame),ally:true,secrets:0,quest:false,mini:0},undefined,undefined,true)
    }).catch(()=>{canvas.title='Не удалось загрузить портрет'})
    return canvas
  }
  function decorate(deck:Entry,link:HTMLAnchorElement){
    const look=deckLook(deck.id)
    get('lookName').textContent=deck.name
    get('lookError').textContent=''
    const refresh=()=>get('sample').replaceChildren(preview(deck.faction,look))
    function options<K extends keyof DeckLook>(key:K,names:Record<DeckLook[K],string>){
      const group=get(key+'s')
      group.replaceChildren()
      for(const value of Object.keys(names) as DeckLook[K][]){
        const button=el('button',names[value])
        button.setAttribute('aria-pressed',String(look[key]===value))
        button.onclick=()=>{
          look[key]=value
          for(const b of group.children)b.setAttribute('aria-pressed',String(button===b))
          refresh()
        }
        group.append(button)
      }
    }
    options('back',backs)
    options('frame',frames)
    refresh()
    get('applyLook').onclick=()=>{
      try{saveLook(deck.id,look)}
      catch{get('lookError').textContent='Не удалось сохранить украшения';return}
      link.querySelector('canvas')!.replaceWith(preview(deck.faction,look))
      dialog.close()
    }
    dialog.showModal()
  }
  get('closeLook').onclick=()=>dialog.close()
  function tile(deck:Entry){
    const article=el('article')
    const link=el('a')
    link.href='?deck='+encodeURIComponent(deck.id)
    link.setAttribute('aria-label','Открыть в конструкторе · '+deck.name)
    link.append(preview(deck.faction,deckLook(deck.id)),el('h3',deck.name))
    const bar=el('footer')
    const button=el('button','✧  Украшения')
    button.setAttribute('aria-label','Украшения · '+deck.name)
    button.onclick=()=>decorate(deck,link)
    bar.append(el('span',deck.status+' · '+deck.total+'/'+deckSize),button)
    article.append(link,bar)
    return article
  }
  function render(){
    const groups=get('groups')
    groups.replaceChildren()
    const entries:Entry[]=[]
    try{
      for(const d of readDecks().decks){
        const {ready,error}=checkDeck(d,pool)
        entries.push({...d,total:d.ids.length,status:ready?'Готова':error?'Проверить':'Черновик'})
      }
    }catch{groups.append(el('p','Не удалось прочитать сохранённые колоды. Доступны шаблоны.'))}
    for(const d of presets){
      if(d.faction&&d.faction!=='neutral')entries.push({id:d.id,name:d.name.split(' · ').at(-1)!,faction:d.faction,total:d.cards.length,status:'Шаблон'})
    }
    const homes=new Set([...presets.map(d=>d.faction),...entries.map(d=>d.faction)])
    for(const home of homes){
      if(!home||home==='neutral')continue
      const section=el('section')
      section.style.setProperty('--tone',factions[home].color)
      section.append(el('h2',factions[home].name))
      for(const deck of entries)if(deck.faction===home)section.append(tile(deck))
      groups.append(section)
    }
  }
  render()
  window.addEventListener('pageshow',event=>{if(event.persisted)render()})
}
