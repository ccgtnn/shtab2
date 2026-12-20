import {arcs,flames} from './domain/magicFx.ts'
import {magicKey,readMagic} from './workshop/magic.ts'

export function magicSharing(select:HTMLSelectElement,power:HTMLInputElement,levels?:()=>number[]){
  const box=document.getElementById('magic-share-panel')!
  const voice=document.querySelector<HTMLSelectElement>('#bolt-voice')!
  const status=document.getElementById('magic-status')!
  const load=document.querySelector<HTMLButtonElement>('#magic-load')!
  const read=()=>readMagic(localStorage.getItem(magicKey(select.value)))
  function sync(){
    const key=select.value
    box.hidden=!Object.hasOwn(arcs,key)&&!Object.hasOwn(flames,key)
    status.textContent=''
    if(box.hidden)return
    try{load.disabled=!read()}catch{load.disabled=true}
  }
  function save(reset:boolean){
    const key=select.value
    try{
      const data={intensity:power.valueAsNumber,boltVoice:key==='bolt'?voice.value:undefined,
        levels:Object.hasOwn(arcs,key)?levels?.():undefined}
      if(reset)localStorage.removeItem(magicKey(key))
      else localStorage.setItem(magicKey(key),JSON.stringify(data))
      sync()
      status.textContent=(reset?'Профиль удалён. ':'Профиль варианта сохранён. ')+'Открой конструктор заново.'
    }catch{status.textContent='Не удалось сохранить профиль в браузере.'}
  }
  document.getElementById('magic-share')!.onclick=()=>save(false)
  document.getElementById('magic-reset')!.onclick=()=>save(true)
  load.onclick=()=>{
    try{
      const data=read()
      if(!data)return sync()
      power.valueAsNumber=data.intensity
      power.dispatchEvent(new Event('input'))
      if(data.boltVoice){
        voice.value=data.boltVoice
        voice.dispatchEvent(new Event('change'))
      }
      if(data.levels){
        const sliders=document.querySelectorAll<HTMLInputElement>('#sound-settings .mix input')
        data.levels.forEach((value,i)=>{
          sliders[i].valueAsNumber=value
          sliders[i].dispatchEvent(new Event('input'))
        })
      }
      status.textContent='Профиль загружен.'
    }catch{status.textContent='Не удалось прочитать профиль.'}
  }
  return sync
}
