import {faces,loadProfile,profile,type Settings} from './settings.ts'
import {controls} from './controls.ts'
import {preview} from './preview.ts'
import {mixRarities} from './field.ts'
import {categories,selection,type CategoryId,type Mode} from './comparisons.ts'
import {editor} from './editor.ts'
import {copySettings,readProfile,storage} from './storage.ts'

const canvas=document.querySelector('canvas')!
const caption=document.querySelector<HTMLElement>('#caption')!
const output=document.querySelector('output')!
const count=document.querySelector<HTMLInputElement>('#field input')!
const category=document.querySelector<HTMLSelectElement>('#compare select')!
const buttons=[...document.querySelectorAll<HTMLButtonElement>('nav button')]
const images=new Map<string,HTMLImageElement>()
const view=preview(canvas,images)
const device=()=>profile(innerWidth,innerHeight)
const profiles={phone:editor(readProfile('phone'),'phone'),desktop:editor(readProfile('desktop'),'desktop')}
const store=storage(output)
let active=device()
let mode:Mode='compare'
let id:CategoryId='silence'
const model=()=>profiles[active]
const bulk=()=>mode==='field'&&model().selected===undefined
let current:Settings
let queued=0
let notice=''

function draw(){
  queued=0
  const {selected,data}=model()
  view.render(mode,id,mode==='field'?data.settings:current,data.count,data.edits,selected)
  const scope=selected===undefined?'':(selected>=7?'Противник':'Союзник')+' №'+(selected%7+1)
  const hint=categories[id].shield?'Демо щита · выбор меняет оформление':'Нажми на вариант, чтобы применить'
  caption.textContent=mode==='compare'?(notice||hint):bulk()?'Противник сверху · изменение всех существ':
    (scope|| (current.side==='ally'?'Союзник':'Противник'))+' · '+faces[current.face]
  document.querySelector('#scope strong')!.textContent=scope
}
function schedule(){
  if(!queued)queued=requestAnimationFrame(draw)
}
function save(drag=false){
  document.querySelector('textarea')!.hidden=true
  output.textContent=''
  store(active,model().data,drag)
}
function commit(patch:Partial<Settings>,drag=false){
  model().write(patch,bulk())
  save(drag)
  if(drag)schedule()
  else refresh()
}
const sync=controls({
  current:()=>current,mixed:k=>bulk()&&model().mixed(k),
  change:(k,drag)=>commit({[k]:current[k]},drag),
  reset:keys=>{model().resetGroup(keys,bulk());save();refresh()},
  category:()=>mode==='compare'?id:undefined,
  locked:()=>mode==='field'||model().selected!==undefined
})

function refresh(){
  notice=''
  const m=model(),chosen=m.selected!==undefined
  current={...(bulk()?m.bulk:m.current)}
  count.value=String(m.data.count)
  document.querySelector<HTMLElement>('#field')!.hidden=mode!=='field'
  document.querySelector<HTMLElement>('#compare')!.hidden=mode!=='compare'
  document.querySelector<HTMLElement>('#scope')!.hidden=!chosen
  document.querySelector<HTMLElement>('#reset')!.hidden=!chosen
  document.querySelector('#profile')!.textContent=active==='phone'?'Телефон':'ПК'
  buttons.forEach(button=>button.setAttribute('aria-pressed',String(mode===button.dataset.mode)))
  canvas.style.cursor=mode==='field'||mode==='compare'?'pointer':'default'
  document.querySelector('textarea')!.hidden=true
  sync()
  cancelAnimationFrame(queued)
  draw()
}

function navigation(){
  for(const [key,entry] of Object.entries(categories))category.add(new Option(entry.title,key))
  category.value=id
  category.onchange=()=>{id=category.value as CategoryId;refresh()}
  buttons.forEach(button=>button.onclick=()=>{mode=button.dataset.mode as Mode;refresh()})
  canvas.onclick=e=>{
    if(mode==='compare'){
      const picked=view.optionAt(e.offsetX,e.offsetY)
      if(!picked)return
      const patch=selection(id,picked.s)
      const hidden=categories[id].shield&&(current.taunt!=='active'||current.silence!=='off')
      if(!hidden)mode='large'
      commit(patch)
      if(hidden){
        notice='Выбрано · '+picked.label+' · провокация без изменений'
        caption.textContent=notice
      }
    }else if(mode==='field'){
      const slot=view.pick(e.offsetX,e.offsetY)
      if(slot){model().select(slot.id);refresh()}
    }
  }
  document.querySelector<HTMLButtonElement>('#all')!.onclick=()=>{model().select();refresh()}
  document.querySelector<HTMLButtonElement>('#mix')!.onclick=()=>{
    const m=model()
    mixRarities(m.data.edits)
    m.select(m.selected)
    save()
    refresh()
  }
  count.onchange=()=>{
    const m=model()
    if(count.validity.valid&&count.value)m.data.count=count.valueAsNumber
    m.select(m.selected)
    save()
    refresh()
  }
}

function actions(){
  document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{model().resetSlot();save();refresh()}
  document.querySelector<HTMLButtonElement>('#profileReset')!.onclick=()=>{
    if(!confirm('Сбросить весь профиль '+(active==='phone'?'телефона':'ПК')+', включая настройки всех существ?'))return
    profiles[active]=editor(loadProfile(null,active),active)
    save()
    refresh()
  }
  document.querySelector<HTMLButtonElement>('#copy')!.onclick=()=>{
    const {data,selected,current}=model()
    copySettings({profile:active,...data,selected,current},output)
  }
  window.addEventListener('resize',()=>{
    if(active!==device()){active=device();refresh()}
    else schedule()
  })
  new ResizeObserver(schedule).observe(canvas)
}
async function start(){
  await Promise.all(Object.keys(faces).map(async key=>{
    const image=new Image()
    image.src=import.meta.env.BASE_URL+'art/'+key+'.webp'
    await image.decode()
    images.set(key,image)
  }))
  if(active==='phone')document.querySelector<HTMLDetailsElement>('body>details')!.open=false
  navigation()
  actions()
  refresh()
}
start().catch(error=>{
  caption.textContent='Ошибка загрузки мастерской'
  console.error(error)
})
