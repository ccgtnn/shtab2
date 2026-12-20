import {abilityTone,chipKnock,play,silence,tokenArrival,unlockImpact} from '../audio.ts'
import {presets} from '../animation/presets.ts'
import {backs,type Back} from '../shared/deckLook.ts'
import {cardArt} from '../workshop/cardArt.ts'
import {discoveryCatalog} from '../release/cardPool.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {Pack,deal} from './pack.ts'
import {scene,tile} from './scene.ts'

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const select=(id:string)=>get<HTMLSelectElement>(id)
const box=get<HTMLButtonElement>('case'),action=get<HTMLButtonElement>('open')
const status=get('status'),root=get('cards'),sound=get('sound')
const options=get<HTMLDialogElement>('options'),zoom=get<HTMLDialogElement>('zoom')
const sceneView=scene(),pool=discoveryCatalog(loadEdits())
const key='voidbreakers.boosters.demo.1'
for(const [value,label] of Object.entries(backs))select('back').add(new Option(label,value))
const controls=['kind','back','speed'].map(select)
select('speed').value=matchMedia('(prefers-reduced-motion: reduce)').matches?'1.5':'1'
let enabled=true
try{
  const saved=JSON.parse(localStorage.getItem(key)??'{}')
  enabled=saved.sound!==false
  for(const input of controls)if([...input.options].some(o=>o.value===saved[input.id]))input.value=saved[input.id]
}catch{}
function reflect(){
  sound.textContent=enabled?'Звук ✓':'Без звука'
  sound.setAttribute('aria-pressed',String(enabled))
}
reflect()
function save(){
  try{localStorage.setItem(key,JSON.stringify({sound:enabled,...Object.fromEntries(controls.map(s=>[s.id,s.value]))}))}catch{}
}
let round=0,loading=false,pack:Pack|undefined,art:ReturnType<typeof cardArt>|undefined
let buttons:HTMLButtonElement[]=[],frame=0,last=0
function wake(){
  if(!frame&&!options.open&&!zoom.open&&!document.hidden){
    last=performance.now()
    frame=requestAnimationFrame(tick)
  }
}
function update(){
  sceneView.paint(pack,buttons)
  box.disabled=!!pack||loading
  action.disabled=loading||!!pack&&(!pack.ready||pack.spotlight||!pack.done&&!pack.starts.includes(Infinity))
  const count=pack?.starts.filter((t,i)=>pack!.elapsed>=t+pack!.duration(i)).length??0
  const label=!pack?'Открыть бустер':pack.done?'Ещё бустер':pack.ready?'Открыть все':'Вскрытие…'
  const text=!pack?'Пять карт · Коснитесь печати':pack.done?'Все карты открыты · Нажмите на карту для просмотра':
    pack.spotlight?'Легендарная карта':pack.ready?'Выберите карту　·　'+count+' / 5':'Печать открывается'
  if(action.textContent!==label)action.textContent=label
  if(status.textContent!==text)status.textContent=text
}
function tick(now:number){
  frame=0
  if(!pack||document.hidden||options.open||zoom.open)return
  const before=pack.elapsed
  const cues=pack.advance(Math.max(0,Math.min(100,now-last))*Number(select('speed').value))
  last=now
  if(enabled){
    if(before<480&&pack.elapsed>=480)play({params:presets.heavy,material:'metal'},true)
    if(before<770&&pack.elapsed>=770)tokenArrival()
  }
  for(const i of cues){
    const card=pack.cards[i]
    buttons[i].setAttribute('aria-label','Посмотреть · '+card.name)
    if(!enabled)continue
    if(card.rarity==='legendary'){
      play({params:presets.heavy,material:'shield'},true)
      abilityTone('buff')
    }else if(card.rarity==='epic')tokenArrival()
    else if(card.rarity==='rare')play({params:presets.light,material:'shield'},true)
    else chipKnock()
  }
  update()
  if(!pack.ready||pack.starts.some((t,i)=>Number.isFinite(t)&&pack!.elapsed<t+pack!.duration(i)+360))frame=requestAnimationFrame(tick)
}
function inspect(canvas:HTMLCanvasElement){
  const copy=document.createElement('canvas')
  copy.width=canvas.width;copy.height=canvas.height
  copy.getContext('2d')!.drawImage(canvas,0,0)
  zoom.querySelector('div')!.replaceChildren(copy)
  zoom.showModal()
}
function reset(){
  cancelAnimationFrame(frame);frame=0
  silence()
  pack=undefined;buttons=[]
  root.replaceChildren()
  update()
}
async function open(){
  if(loading||pack)return
  loading=true
  if(enabled){unlockImpact();chipKnock()}
  update()
  status.textContent='Подготовка карт…'
  const style=select('back').value as Back
  try{
    const cards=deal(pool,round,select('kind').value==='legend')
    const graphics=await (art??=cardArt())
    await Promise.all(cards.map(c=>graphics.thumbnail(c.art).decode()))
    buttons=cards.map((card,i)=>{
      const face=graphics.surfaceFor(card).preview()
      const button=tile(face,style,card.rarity!)
      button.setAttribute('aria-label','Открыть карту '+(i+1))
      button.onclick=()=>{
        if(!pack?.ready)return
        if(pack.elapsed>=pack.starts[i]+pack.duration(i)){inspect(face);return}
        if(!pack.reveal(i))return
        if(enabled){unlockImpact();chipKnock()}
        wake()
      }
      return button
    })
    root.replaceChildren(...buttons)
    pack=new Pack(cards)
    round++
    loading=false
    update();wake()
  }catch{
    loading=false;art=undefined;reset()
    status.textContent='Не удалось загрузить карты. Попробуйте ещё раз.'
  }
}
box.onclick=open
action.onclick=()=>{
  if(!pack){void open();return}
  if(pack.done){reset();void open();return}
  if(enabled)unlockImpact()
  pack.all()
  update();wake()
}
sound.onclick=()=>{
  enabled=!enabled
  if(enabled)unlockImpact()
  else silence()
  reflect();save()
}
get('settings').onclick=()=>options.showModal()
for(const input of controls)input.onchange=save
options.onclose=wake
zoom.onclick=()=>zoom.close()
zoom.onclose=()=>{zoom.querySelector('div')!.replaceChildren();wake()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();else wake()})
new ResizeObserver(()=>{sceneView.resize();if(!loading)update()}).observe(get('stage'))
update()
