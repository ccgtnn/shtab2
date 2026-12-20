import {abilityTone,chipKnock,play,silence,tokenArrival,unlockImpact} from '../audio.ts'
import {presets} from '../animation/presets.ts'
import {backs,type Back} from '../shared/deckLook.ts'
import {bindTilt,bindBacks} from './tilt.ts'
import {preparePack} from './prepare.ts'
import {discoveryCatalog} from '../release/cardPool.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {Pack} from './pack.ts'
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
const settle=bindTilt(box),clearBack=bindBacks(root)
const prepare=preparePack(pool)
let round=0,loading=false,pack:Pack|undefined
const next=()=>prepare(round,select('kind').value==='legend')
function warm(){
  try{next()}catch{ /* The open command reports an invalid catalog. */ }
}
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
  const message=loading&&pack?.elapsed===420?'Подготовка карт…':text
  if(status.textContent!==message)status.textContent=message
}
function tick(now:number){
  frame=0
  if(!pack||document.hidden||options.open||zoom.open)return
  const before=pack.elapsed,wasDone=pack.done
  const cues=pack.advance(Math.max(0,Math.min(100,now-last))*Number(select('speed').value),!loading)
  last=now
  if(pack.done&&!wasDone)warm()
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
  if(loading&&pack.elapsed>=420)return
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
  clearBack()
  root.replaceChildren()
  update()
}
async function open(){
  if(loading||pack)return
  loading=true
  if(enabled){unlockImpact();chipKnock()}
  settle()
  const style=select('back').value as Back
  try{
    const {cards,ready}=next()
    pack=new Pack(cards)
    update();wake()
    const faces=await ready
    buttons=cards.map((card,i)=>{
      const face=faces[i]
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
    round++
    loading=false
    update();wake()
  }catch{
    loading=false;reset()
    status.textContent='Не удалось загрузить карты. Попробуйте ещё раз.'
  }
}
box.onclick=open
action.onclick=()=>{
  if(!pack){void open();return}
  if(pack.done){reset();void open();return}
  if(enabled)unlockImpact()
  clearBack()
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
for(const input of controls)input.onchange=()=>{
  save()
  if(input.id==='kind'&&(!pack||pack.done))warm()
}
options.onclose=wake
zoom.onclick=()=>zoom.close()
zoom.onclose=()=>{zoom.querySelector('div')!.replaceChildren();wake()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();else wake()})
new ResizeObserver(()=>{sceneView.resize();if(!loading)update()}).observe(get('stage'))
update()
warm()
