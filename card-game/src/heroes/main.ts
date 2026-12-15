import divineUrl from './divine.webp?inline'
import {matchControls} from './matchControls.ts'
import {reactionControls} from './reactionControls.ts'
import {changeControls} from './changeControls.ts'
import {loadFrames} from '../workshop/render.ts'
import {artworks} from './cards.ts'
import {cardViewer,type Resources} from './preview.ts'
import {heroes} from '../scene/layout.ts'
import {ranges} from '../ranges.ts'
import {stateLayer} from '../scene/states/index.ts'
import type {Demos} from '../scene/states/model.ts'
import {stateControls} from './stateControls.ts'
import {frameClock,type Painter} from './timeline.ts'
import {heroSurface} from './render.ts'
import {defaults,desktop,limits,capacity,materials,spheres,factions,faces,fields,restore,variants,type Settings} from './settings.ts'

const stage=document.querySelector('section')!
const panel=document.querySelector('details')!
const status=document.querySelector('output')!
const fallback=document.querySelector('textarea')!
const face=document.querySelector<HTMLSelectElement>('#face')!
const side=document.querySelector<HTMLSelectElement>('#side')!
const sphere=document.querySelector<HTMLSelectElement>('#sphere')!
const faction=document.querySelector<HTMLSelectElement>('#faction')!
for(const [value,title] of Object.entries(spheres))sphere.add(new Option(title,value))
for(const value of factions)faction.add(new Option(value,value))
const material=document.querySelector<HTMLSelectElement>('#material')!
const animate=document.querySelector<HTMLInputElement>('#animate')!
const finishes=Object.keys(materials) as Settings['material'][]
for(const id of finishes)material.add(new Option(id+' · '+materials[id],id))
const counter=document.querySelector<HTMLElement>('#capacity')!
const migrated=new Set<string>()
const clock=frameClock()
const quest=document.querySelector<HTMLInputElement>('#quest')!
const modes=Array.from(document.querySelectorAll<HTMLButtonElement>('nav button'))
const names=Object.keys(variants) as Settings['variant'][]
const portraits=Object.keys(faces) as Settings['face'][]
const key=(profile:string)=>'voidbreakers.sandbox.heroes.'+profile
const profile=()=>innerWidth<=640&&innerHeight>=innerWidth?'phone':'desktop'
const presets={phone:defaults,desktop}
function load(name:keyof typeof presets){
  try{return restore(JSON.parse(localStorage.getItem(key(name))??'null'),presets[name],()=>migrated.add(name))}
  catch{return {...presets[name]}}
}
const profiles={phone:load('phone'),desktop:load('desktop')}
let device:keyof typeof profiles=profile()
let mode=0
const current=()=>profiles[device]
const match=matchControls(current,clock.seconds,render,stage)
const combat=reactionControls(current,clock.seconds,render)
const change=changeControls(current,clock.seconds,render,stage,face)
let demos:Demos={}
const syncStates=stateControls(current,name=>{
  demos[name]={start:clock.seconds(),action:current()[name]?'apply':'remove'}
},names=>{
  demos={}
  for(const name of names)demos[name]={start:clock.seconds(),action:'play'}
  render()
})
const controls=document.querySelector<HTMLElement>('#sliders')!
const sliders=ranges(controls,fields,current,
  name=>current().quest || !['required','progress','ring'].includes(name))
const inputs=controls.querySelectorAll('input')
const slider=(key:typeof fields[number][0])=>inputs[fields.findIndex(([name])=>name===key)]
const buttons=names.map(name=>{
  const button=document.createElement('button')
  button.textContent=name
  button.title=variants[name]
  button.onclick=()=>{
    current().variant=name
    if(mode===2||mode===3)mode=0
    save()
  }
  document.querySelector('#styles')!.append(button)
  return button
})
const viewer=cardViewer(stage,current)
for(const name of portraits)face.add(new Option(faces[name],name))
async function loadImage(file:string){
  return decodeImage(import.meta.env.BASE_URL + 'art/' + file)
}
async function decodeImage(url:string){
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}
const previews=finishes.map(()=>{
  const figure=document.createElement('figure')
  const canvas=document.createElement('canvas')
  const label=document.createElement('figcaption')
  canvas.width=canvas.height=896
  figure.append(canvas,label)
  return {figure,canvas,label,draw:heroSurface(canvas)}
})

let assets:Resources|undefined
function render(){
  const s=current()
  document.querySelector('#profile')!.textContent=device==='phone'?'Телефон':'ПК'
  match.sync(mode===4,!!assets)
  combat.sync(!!assets)
  change.sync(!!assets)
  syncStates()
  face.value=s.face
  side.selectedIndex=s.ally?0:1
  sphere.value=s.sphere
  faction.value=s.faction
  material.value=s.material
  animate.checked=s.animate
  const cap=limits(s)
  counter.textContent='Занято '+cap.used+'/'+capacity+(cap.used===capacity?' · Чтобы добавить знак, освободите место.':'')
  document.querySelector<HTMLElement>('#migration')!.hidden=!migrated.has(device)
  quest.checked=s.quest
  quest.disabled=!cap.canQuest
  for(const name of ['secrets','mini'] as const){
    const input=slider(name)
    input.max=String(cap[name])
    input.disabled=cap[name]===0
  }
  slider('progress').max=String(s.required)
  sliders.forEach(update=>update())
  modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)))
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(names[i]===s.variant)))
  if(!assets)return
  viewer.reset(assets)
  const portrait=assets.images.get(s.face)!
  const compare=mode===2||mode===3
  stage.classList.toggle('compare',compare)
  stage.classList.toggle('materials',mode===3)
  if(mode===4)return clock([match.painter(assets.images)],s.speed)
  const diameter=heroes(innerWidth,innerHeight)[0].r*2*s.size/100
  const width=Math.min((stage.clientWidth-28)/(compare?2:1),diameter*1.4*(mode===1?2.5:mode===3?1.45:1))
  const views=mode===3?finishes.map(material=>({...s,variant:'C' as const,material})):
    (mode===2?names:[s.variant]).map(variant=>({...s,variant}))
  const painters:Painter[]=[]
  const reaction=combat.animation()
  if(reaction)painters.push(reaction.advance)
  const transfer=change.transfer(assets.images)
  const states=stateLayer(s,demos,clock.seconds())
  stage.replaceChildren(...views.map((view,i)=>{
    const {figure,canvas,label,draw}=previews[i]
    canvas.style.width=width+'px'
    const {slots,paint}=draw(portrait,view,states,transfer,reaction)
    if(paint)painters.push(paint)
    viewer.register(canvas,slots)
    label.textContent=view.variant==='C'&&(mode===3||view.material!=='C')?
      view.material+' · '+materials[view.material]:view.variant+' · '+variants[view.variant]
    return figure
  }))
  if(transfer)painters.unshift((_,seconds)=>{change.advance(seconds);return false})
  clock(painters,s.speed)
}
function save(){
  fallback.hidden=true
  status.value=''
  try{localStorage.setItem(key(device),JSON.stringify(current()));migrated.delete(device)}
  catch{status.value='Хранилище недоступно. Настройки действуют до закрытия.'}
  render()
}
panel.oninput=e=>{
  const s=current()
  if(e.target===face)change.reset()
  if(e.target===slider('hp'))s.maxHP=Math.max(s.hp,s.maxHP)
  if(e.target===slider('maxHP'))s.hp=Math.min(s.hp,s.maxHP)
  if(e.target===slider('hp')||e.target===slider('maxHP')||e.target===slider('attack')||e.target===slider('armor')||
    (e.target instanceof Element&&e.target.closest('#reactionRanges')))combat.cancel()
  if(e.target===material){
    s.variant='C'
    if(mode===3)mode=0
  }
  s.material=material.value as Settings['material']
  s.animate=animate.checked
  s.sphere=sphere.value as Settings['sphere']
  s.faction=faction.value as Settings['faction']
  s.quest=quest.checked
  s.progress=Math.min(s.progress,s.required)
  s.face=portraits[face.selectedIndex]
  s.ally=side.selectedIndex===0
  save()
}
modes.forEach((button,index)=>button.onclick=()=>{
  if(index===4&&mode!==4){combat.cancel();change.reset();demos={};panel.scrollTop=0}
  if(mode===4&&index!==4)match.cancel()
  mode=index
  render()
})
document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{
  demos={}
  change.reset()
  match.cancel()
  profiles[device]={...presets[device]}
  combat.reset()
  save()
}
document.querySelector<HTMLButtonElement>('#copy')!.onclick=async()=>{
  fallback.value=JSON.stringify({profile:device,...current()},null,2)
  try{
    await navigator.clipboard.writeText(fallback.value)
    fallback.hidden=true
    status.value='Настройки скопированы'
  }catch{
    fallback.hidden=false
    fallback.select()
    status.value='Скопируйте выделенный текст'
  }
}
window.addEventListener('resize',()=>{
  if(device!==profile()){
    demos={}
    change.reset()
    match.cancel()
    device=profile()
    combat.reset()
    fallback.hidden=true
    status.value=''
  }
  render()
})
new ResizeObserver(render).observe(stage)
Promise.all([
  loadFrames(loadImage),
  Promise.all([...portraits,...artworks].map(async name=>[name,await loadImage(name+'.webp')] as const)),
  decodeImage(divineUrl),
]).then(([textures,entries,crest])=>{
  assets={textures,images:new Map<string,HTMLImageElement>(entries).set('divineCrest',crest)}
  render()
}).catch(()=>{stage.textContent='Не удалось открыть портреты или карты'})
