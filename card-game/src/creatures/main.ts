import {faces,loadProfile,profile,storageKey,type Settings} from './settings.ts'
import {controls} from './controls.ts'
import {preview,type Mode} from './preview.ts'
import {field,applyToAll,mixRarities} from './field.ts'

const canvas=document.querySelector('canvas')!
const caption=document.querySelector('#caption')!
const output=document.querySelector('output')!
const count=document.querySelector<HTMLInputElement>('#field input')!
const all=document.querySelector<HTMLButtonElement>('#all')!
const fallback=document.querySelector('textarea')!
const buttons=[...document.querySelectorAll<HTMLButtonElement>('nav button')]
const images=new Map<string,HTMLImageElement>()

async function start(){
  await Promise.all([...Object.keys(faces),'cards/legend'].map(async id=>{
    const image=new Image()
    image.src=import.meta.env.BASE_URL+'art/'+id+'.webp'
    await image.decode()
    images.set(id,image)
  }))
  const view=preview(canvas,images)
  const device=():ReturnType<typeof profile>=>profile(innerWidth,innerHeight)
  function load(key:ReturnType<typeof profile>){
    try{return loadProfile(localStorage.getItem(storageKey(key)),key)}catch{return loadProfile(null,key)}
  }
  const profiles={phone:load('phone'),desktop:load('desktop')}
  let active=device()
  let mode:Mode='large'
  let selected:number|undefined
  const data=()=>profiles[active]
  let current=data().settings
  const sync=controls(()=>current,change,k=>mode==='field'&&selected===undefined&&
    Object.values(data().edits).some(edit=>edit[k]!==undefined&&edit[k]!==current[k]))
  const modes:Mode[]=['game','large','frames','stats','rarity','field']
  function draw(){
    const {settings,count,edits}=data()
    view.render(mode,settings,count,edits,selected)
    caption.textContent=mode==='field'?(selected===undefined?'Противник сверху · Союзник снизу · Настройка всех':
      (selected>=7?'Противник':'Союзник')+' №'+(selected%7+1)+' · '+faces[current.face]):
      faces[current.face]+' · '+(current.side==='ally'?'Союзник':'Противник')
  }
  function refresh(){
    const {settings,count:n,edits}=data()
    current=selected===undefined?settings:field(innerWidth,innerHeight,n,settings,edits).find(p=>p.id===selected)!.s
    count.value=String(n)
    all.disabled=selected===undefined
    document.querySelector<HTMLElement>('#field')!.hidden=mode!=='field'
    document.querySelector('#profile')!.textContent=active==='phone'?'Телефон':'ПК'
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(mode===modes[i])))
    canvas.style.cursor=mode==='field'?'pointer':'default'
    fallback.hidden=true
    sync()
    draw()
  }
  function save(){
    fallback.hidden=true
    output.textContent=''
    try{localStorage.setItem(storageKey(active),JSON.stringify(data()))}
    catch{output.textContent='Автосохранение недоступно'}
  }
  function change(k:keyof Settings){
    const {edits}=data()
    if(selected!==undefined)Object.assign(edits[selected]??={},{[k]:current[k]})
    else if(mode==='field')applyToAll(edits,k,current)
    if(k==='shape')sync()
    save()
    draw()
  }
  buttons.forEach((button,i)=>button.onclick=()=>{
    mode=modes[i]
    selected=undefined
    refresh()
  })
  canvas.onclick=e=>{
    if(mode!=='field')return
    selected=view.pick(e.offsetX,e.offsetY)?.id
    refresh()
  }
  document.querySelector<HTMLButtonElement>('#mix')!.onclick=()=>{
    mixRarities(data().edits)
    selected=undefined
    save()
    refresh()
  }
  all.onclick=()=>{selected=undefined;refresh()}
  count.onchange=()=>{
    if(count.validity.valid&&count.value)data().count=count.valueAsNumber
    selected=undefined
    save()
    refresh()
  }
  document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{
    if(selected===undefined)profiles[active]=loadProfile(null,active)
    else delete data().edits[selected]
    save()
    refresh()
  }
  document.querySelector<HTMLButtonElement>('#copy')!.onclick=async()=>{
    fallback.value=JSON.stringify({profile:active,...data(),selected,current},null,2)
    try{await navigator.clipboard.writeText(fallback.value);output.textContent='JSON скопирован'}
    catch{fallback.hidden=false;fallback.select();output.textContent='Скопируйте выделенный JSON'}
  }
  window.addEventListener('resize',()=>{
    if(active!==device()){
      active=device()
      selected=undefined
      refresh()
    }else draw()
  })
  new ResizeObserver(draw).observe(canvas)
  refresh()
}
start().catch(error=>{
  caption.textContent='Ошибка загрузки мастерской'
  console.error(error)
})
