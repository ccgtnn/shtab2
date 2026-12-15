import { gallery, kinds, miniSize } from './layout.ts'
import { drawCard, labels, ornament, type Textures } from './render.ts'

const samples={
  creature:{title:'Страж разлома',description:'Провокация. При получении урона восстанавливает 1 здоровье вашему герою.',cost:3},
  spell:{title:'Огненный шар',description:'Наносит 3 урона выбранному врагу.',cost:3},
  weapon:{title:'Клинок рассвета',description:'После атаки восстанавливает 1 здоровье вашему герою.',cost:4},
}
const long={
  title:'Хранитель расколотого небосвода',
  description:'В конце вашего хода восстанавливает два здоровья всем дружественным существам, которые получили урон в этом раунде.',
}
const colors={'Бирюзовый':'#48e1de','Багровый':'#ff4769','Фиолетовый':'#bb8aff'}
const checkbox=document.querySelector('input')!
const status=document.querySelector('p')!
let selected=0
let color=colors.Бирюзовый

async function load(file:string){
  const image=new Image()
  image.src=import.meta.env.BASE_URL + 'art/' + file
  await image.decode()
  return image
}

async function start(){
  const names=['silver','gold','mana','attack','health','legend','spell','weapon'] as const
  const textures=Object.fromEntries(await Promise.all(names.map(async key=>
    [key,await load('cards/'+key+'.webp')]))) as Textures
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
  const rarities=['Обычная','Легендарная'].map((name,i)=>button('rarity',name,()=>{
    selected=selected%3+3*i
  }))
  const tones=Object.entries(colors).map(([name,tone])=>{
    const b=button('colors',name,()=>{color=tone})
    b.style.setProperty('--tone',tone)
    return b
  })
  function slot(group:string){
    const canvas=document.createElement('canvas')
    const scale=group==='hand'?1:2
    canvas.width=348*scale
    canvas.height=528*scale
    const ctx=canvas.getContext('2d')!
    ctx.setTransform(scale,0,0,scale,24*scale,48*scale)
    const b=button(group,'',()=>{selected=Number(b.dataset.index)})
    b.append(canvas)
    return {b,ctx}
  }
  const cards=gallery.map(()=>slot('gallery'))
  const hand=Array.from({length:5},()=>slot('hand'))
  function resize(){
    const size=miniSize(document.documentElement.clientWidth,innerHeight)
    for(const {b} of hand) b.style.width=size.width+'px'
  }
  function render(){
    document.body.style.setProperty('--accent',color)
    const active=gallery[selected]
    function pressed(b:HTMLButtonElement,on:boolean){
      b.setAttribute('aria-pressed',String(on))
    }
    types.forEach((b,i)=>pressed(b,kinds[i]===active.kind))
    rarities.forEach((b,i)=>pressed(b,Boolean(i)===active.legend))
    tones.forEach((b,i)=>pressed(b,Object.values(colors)[i]===color))
    const patterns={creature:undefined,spell:ornament(textures.spell,color),weapon:ornament(textures.weapon,color)}
    function paint({b,ctx}:ReturnType<typeof slot>,index:number,mini:boolean){
      const {kind,legend}=gallery[index]
      const face={kind,legend,color,attack:2,health:5,...samples[kind],...(checkbox.checked?long:{})}
      b.dataset.index=String(index)
      b.setAttribute('aria-label',[face.title,labels[kind],legend?'Легендарная':'Обычная',face.description].join('. '))
      pressed(b,selected===index)
      ctx.clearRect(-24,-48,348,528)
      drawCard(ctx,face,art[kind],textures,patterns[kind],mini)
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
