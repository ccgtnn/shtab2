import {avatars,parseProfile,type Profile} from './model.ts'
import {profiles} from './store.ts'
import './style.css'

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const panel=el<HTMLDialogElement>('profile')
const input=el<HTMLInputElement>('playerName')
const file=el<HTMLInputElement>('profileFile')
const message=el('profileStatus')
declare const __PROFILE_ART__:Record<string,string>
const portrait=(id:string)=>typeof __PROFILE_ART__==='undefined'?'art/tokens/vb2-'+id+'.webp':__PROFILE_ART__[id]
let snapshot:Awaited<ReturnType<typeof profiles.read>>
let avatar:Profile['avatar']
function select(value:typeof avatar){
  avatar=value
  el<HTMLImageElement>('portrait').src=portrait(value)
  for(const button of el('faces').children)button.setAttribute('aria-pressed',String(button.id==='face'+value))
}
for(const id of avatars){
  const button=document.createElement('button')
  button.type='button'
  button.id='face'+id
  button.setAttribute('aria-label','Портрет '+id)
  const image=new Image()
  image.alt=''
  image.src=portrait(id)
  button.append(image)
  button.onclick=()=>select(id)
  el('faces').append(button)
}
function render({data}:typeof snapshot){
  input.value=data.name
  select(data.avatar)
  el('profileName').textContent=data.name
  el<HTMLImageElement>('miniPortrait').src=portrait(data.avatar)
  el('profileLevel').textContent='Ур. '+data.level
  el('progress').textContent='Уровень '+data.level+'  ·  Опыт '+data.xp
  for(const [key,n] of Object.entries(data.stats))el(key).textContent=String(n)
  const total=Object.values(data.stats).reduce((a,b)=>a+b,0)
  el('games').textContent=String(total)
}
async function load(){
  message.textContent=''
  try{
    snapshot=await profiles.read()
    render(snapshot)
    el<HTMLFieldSetElement>('profileFields').disabled=false
  }catch{
    el<HTMLFieldSetElement>('profileFields').disabled=true
    message.textContent='Не удалось прочитать профиль. Проверьте доступ к хранилищу браузера.'
  }
}
function openProfile(){
  if(!panel.open)panel.showModal()
  void load()
}
el('openProfile').onclick=openProfile
el('closeProfile').onclick=()=>panel.close()
panel.onclose=()=>{
  if(location.hash==='#profile')history.replaceState(null,'',location.pathname+location.search)
}
async function save(data:Profile,revision:number){
  try{
    snapshot=await profiles.save(data,revision)
    render(snapshot)
    message.textContent='Профиль сохранён на этом устройстве'
  }catch(error){
    message.textContent=error instanceof Error&&error.message.startsWith('Профиль')?error.message:'Не удалось сохранить профиль'
  }
}
el<HTMLFormElement>('profileForm').onsubmit=e=>{
  e.preventDefault()
  if(!input.value.trim()){message.textContent='Введите имя';return}
  void save({...snapshot.data,name:input.value.trim(),avatar},snapshot.revision)
}
el('exportProfile').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot.data,null,2)],{type:'application/json'}))
  link.download='VoidBreakers-profile.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  message.textContent='Экспортирована сохранённая версия профиля'
}
el('importProfile').onclick=()=>file.click()
file.onchange=async()=>{
  const source=file.files?.[0],revision=snapshot.revision
  file.value=''
  if(!source)return
  try{
    if(source.size>1024*1024)throw Error()
    const data=parseProfile(await source.text())
    if(panel.open&&confirm('Заменить текущий профиль и прогресс данными «'+data.name+'»? Колоды сохранятся.'))await save(data,revision)
  }catch{message.textContent='Файл не подходит. Профиль сохранён без изменений.'}
}
window.addEventListener('pageshow',()=>{if(!panel.open)void load()})
window.addEventListener('hashchange',()=>{if(location.hash==='#profile')openProfile()})
if(location.hash==='#profile')openProfile()
else void load()
