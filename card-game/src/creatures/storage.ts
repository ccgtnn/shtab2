import {profileData} from './rarityEffects.ts'
import {loadProfile,storageKey} from './settings.ts'
type Device='desktop'|'phone'
type Data=ReturnType<typeof loadProfile>

export function readProfile(device:Device){
  try{return profileData(localStorage.getItem(storageKey(device)),device)}
  catch{return profileData(null,device)}
}

export function storage(output:HTMLElement){
  const pending=new Map<Device,Data>()
  let timer=0
  function flush(){
    clearTimeout(timer)
    for(const [device,data] of pending){
      try{
        localStorage.setItem(storageKey(device),JSON.stringify(data))
        pending.delete(device)
      }catch{output.textContent='Автосохранение недоступно'}
    }
  }
  window.addEventListener('pagehide',flush)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
  document.addEventListener('change',flush)
  window.addEventListener('blur',flush)
  return (device:Device,data:Data,delay=false)=>{
    pending.set(device,data)
    clearTimeout(timer)
    if(delay)timer=window.setTimeout(flush,220)
    else flush()
  }
}

export function copySettings(value:unknown,output:HTMLElement){
  const fallback=document.querySelector('textarea')!
  fallback.value=JSON.stringify(value,null,2)
  const manual=()=>{
    fallback.hidden=false
    fallback.select()
    output.textContent='Скопируйте выделенный JSON'
  }
  if(!navigator.clipboard)return manual()
  navigator.clipboard.writeText(fallback.value).then(()=>output.textContent='JSON скопирован',manual)
}
