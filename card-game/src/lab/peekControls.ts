import {levels} from '../ai/peek.ts'
import {experiment,type Peeks} from './matchPeek.ts'

export function peekControls(mode:HTMLSelectElement){
  const box=document.getElementById('peekSettings')!
  const fields=['A','B'].map(key=>{
    const level=document.getElementById('peek'+key) as HTMLSelectElement
    const remember=document.getElementById('memory'+key) as HTMLInputElement
    for(const n of levels)level.add(new Option(n?n+'%':'Выкл.',String(n)))
    level.onchange=refresh
    return {level,remember}
  })
  function read(){
    const values=fields.map(({level,remember})=>({
      percent:Number(level.value),memory:!!Number(level.value)&&remember.checked
    })) as Peeks
    return experiment(mode.value,values)
  }
  function refresh(){
    box.hidden=mode.value!=='match'
    for(const {level,remember} of fields)remember.disabled=!Number(level.value)
    const active=!!read()
    document.getElementById('peekHint')!.hidden=!active
    document.getElementById('reviewLabel')!.hidden=box.hidden||active
  }
  return {read,refresh}
}
