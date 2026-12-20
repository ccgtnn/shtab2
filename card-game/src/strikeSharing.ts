import {strikeFields,routeFields,type StrikeProfile} from './domain/strikeFx.ts'
import {readStrike,strikeKey} from './workshop/strike.ts'
import type {createSettings} from './settings.ts'

export function strikeSharing(state:ReturnType<typeof createSettings>,key:()=>keyof typeof state.settings,sync:()=>void){
  const material=document.querySelector<HTMLSelectElement>('#material')!
  const status=document.getElementById('strike-status')!
  const load=document.querySelector<HTMLButtonElement>('#strike-load')!
  const read=()=>readStrike(localStorage.getItem(strikeKey(key())))
  function refresh(){
    status.textContent=''
    try{load.disabled=!read()}catch{load.disabled=true}
  }
  function save(reset:boolean){
    try{
      const route=state.routes[key()]
      const p:StrikeProfile={mode:route.mode,material:(material.value||'auto') as StrikeProfile['material']}
      for(const [k] of strikeFields)p[k]=state.settings[key()][k]
      for(const [k] of routeFields)p[k]=route[k]
      if(reset)localStorage.removeItem(strikeKey(key()))
      else localStorage.setItem(strikeKey(key()),JSON.stringify(p))
      refresh()
      status.textContent=(reset?'Профиль удалён. ':'Профиль удара сохранён. ')+'Открой редактор или бой заново.'
    }catch{status.textContent='Не удалось сохранить профиль.'}
  }
  load.onclick=()=>{
    try{
      const p=read()
      if(!p)return refresh()
      state.resetImpact(key())
      for(const [k] of strikeFields)if(p[k]!==undefined)state.settings[key()][k]=p[k]
      for(const [k] of routeFields)if(p[k]!==undefined)state.routes[key()][k]=p[k]
      if(p.mode)state.routes[key()].mode=p.mode
      material.value=p.material&&p.material!=='auto'?p.material:''
      sync()
      status.textContent='Профиль загружен.'
    }catch{status.textContent='Не удалось прочитать профиль.'}
  }
  document.getElementById('strike-save')!.onclick=()=>save(false)
  document.getElementById('strike-reset')!.onclick=()=>save(true)
  refresh()
  return refresh
}
