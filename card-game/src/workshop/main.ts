import {factionNames,rarities,tint,type Faction,type Rarity} from '../domain/factions.ts'
import {gemIcon} from '../shared/cardSymbols.ts'
import { gallery, kinds, miniSize } from './layout.ts'
import { cardSurface, drawCard, labels, ornament, colors, loadFrames } from './render.ts'

const samples={
  creature:{title:'Страж разлома',description:'Провокация. При получении урона восстанавливает 1 здоровье вашему герою.',cost:3},
  spell:{title:'Огненный шар',description:'Наносит 3 урона выбранному врагу.',cost:3},
  weapon:{title:'Клинок рассвета',description:'После атаки восстанавливает 1 здоровье вашему герою.',cost:4},
}
const long={
  title:'Хранитель расколотого небосвода',
  description:'В конце вашего хода восстанавливает два здоровья всем дружественным существам, которые получили урон в этом раунде.',
}
const checkbox=document.querySelector('input')!
const status=document.querySelector('p')!
let selected=0
let silver:Rarity='common'

async function load(file:string){
  const image=new Image()
  image.src=import.meta.env.BASE_URL + 'art/' + file
  await image.decode()
  return image
}

async function start(){
  const textures=await loadFrames(load)
  const [creature,spell,weapon]=await Promise.all(['08.webp','fire/fire-core.jpg','12.webp'].map(load))
  const art={creature,spell,weapon}
  status.hidden=true

  function button(group:string,text:string,action:()=>void){
    const b=document.createElement('button')
    b.textContent=text
    b.onclick=()=>{ action(); render() }
    document.getElementById(group)!.append(b)
    return b
  }
  const types=kinds.map((kind,i)=>button('types',labels[kind],()=>{
    selected=i+(gallery[selected].legend?3:0)
  }))
  const ranks=(Object.keys(rarities) as Rarity[]).map(id=>{
    const b=button('rarity',rarities[id],()=>{
      if(id!=='legendary')silver=id
      selected=selected%3+(id==='legendary'?3:0)
    })
    b.insertAdjacentHTML('afterbegin',gemIcon(id))
    return {b,id}
  })
  const home=document.querySelector<HTMLSelectElement>('#faction')!
  const tone=document.querySelector<HTMLSelectElement>('#tone')!
  for(const [id,name] of Object.entries(factionNames))home.add(new Option(name,id))
  for(const [name,color] of Object.entries(colors))tone.add(new Option(name,color))
  home.value='legions'
  home.onchange=()=>{tone.value='';render()}
  tone.onchange=render
  function slot(group:string){
    const ctx=cardSurface(group==='hand')
    const b=button(group,'',()=>{selected=Number(b.dataset.index)})
    b.append(ctx.canvas)
    return {b,ctx}
  }
  const cards=gallery.map(()=>slot('gallery'))
  const hand=Array.from({length:5},()=>slot('hand'))
  function resize(){
    const size=miniSize(document.documentElement.clientWidth,innerHeight)
    for(const {b} of hand) b.style.width=size.width+'px'
  }
  function render(){
    const faction=home.value as Faction
    const color=tone.value||tint({faction})
    document.body.style.setProperty('--accent',color)
    const active=gallery[selected]
    function pressed(b:HTMLButtonElement,on:boolean){
      b.setAttribute('aria-pressed',String(on))
    }
    types.forEach((b,i)=>pressed(b,kinds[i]===active.kind))
    for(const {b,id} of ranks)pressed(b,id===(active.legend?'legendary':silver))
    const patterns={creature:undefined,spell:ornament(textures.spell,color),weapon:ornament(textures.weapon,color)}
    function paint({b,ctx}:ReturnType<typeof slot>,index:number,mini:boolean){
      const {kind,legend}=gallery[index]
      const rarity=legend?'legendary':silver
      const face={kind,legend,color,rarity,faction,attack:2,health:5,...samples[kind],...(checkbox.checked?long:{})}
      b.dataset.index=String(index)
      b.setAttribute('aria-label',[face.title,labels[kind],rarities[rarity],factionNames[faction],face.description].join('. '))
      pressed(b,selected===index)
      ctx.clearRect(-24,-48,348,528)
      drawCard(ctx,face,art[kind],textures,patterns[kind],mini?'hand':false)
    }
    cards.forEach((slot,i)=>paint(slot,i,false))
    hand.forEach((slot,i)=>paint(slot,(selected+i+4)%6,true))
  }
  checkbox.onchange=render
  window.addEventListener('resize',resize)
  resize()
  render()
}
start().catch(error=>{
  status.textContent='Не удалось загрузить карты. Обновите страницу.'
  console.error(error)
})
