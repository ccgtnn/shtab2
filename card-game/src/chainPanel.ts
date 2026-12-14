import type {Scenario} from './animation/chains'
import type {Arena} from './animation/arena'
import type {Timeline} from './animation/timeline'

export function chainPanel(run:(mode:Scenario)=>void,stormAvailable:boolean){
  const scenario=document.querySelector<HTMLSelectElement>('#scenario')!
  const interval=document.querySelector<HTMLInputElement>('#interval')!
  const delay=document.querySelector<HTMLElement>('#delay')!
  const debug=document.querySelector<HTMLInputElement>('#debug')!
  const output=document.querySelector<HTMLElement>('#chain-state')!
  const repeat=document.querySelector<HTMLButtonElement>('#repeat-chain')!
  const style=document.querySelector<HTMLSelectElement>('#bolt-mode')!
  const power=document.querySelector<HTMLInputElement>('#intensity')!
  if(!stormAvailable){
    style.value='classic'
    style.options[1].disabled=true
    style.options[1].text='Гроза недоступна'
  }
  function refresh(){
    const bolt=scenario.value==='lightning'
    document.querySelector<HTMLElement>('#bolt-style')!.hidden=!bolt
    document.querySelector<HTMLElement>('#bolt-power')!.hidden=!bolt||style.value!=='storm'
    document.querySelector<HTMLElement>('#percent')!.textContent=power.value+'%'
  }
  scenario.onchange=style.onchange=power.oninput=refresh
  refresh()
  let last:Scenario|undefined
  const label=()=>{delay.textContent=interval.value+' мс'}
  interval.oninput=label
  label()
  function start(mode:Scenario){
    last=mode
    scenario.value=mode
    refresh()
    repeat.disabled=false
    document.querySelector<HTMLDetailsElement>('#tuning')!.open=false
    run(mode)
  }
  document.querySelector<HTMLButtonElement>('#run-chain')!.onclick=()=>start(scenario.value as Scenario)
  repeat.onclick=()=>{if(last)start(last)}
  return {
    debug,
    power:()=>style.value==='storm'?power.valueAsNumber/100:undefined,
    interval:()=>interval.valueAsNumber,
    update(arena:Arena,timeline:Timeline){
      output.hidden=!debug.checked
      if(output.hidden)return
      const ids=arena.shown.flatMap((hp,id)=>hp && arena.busy(id)?[id]:[])
      const text='Цепочки · '+(timeline.chains.ids.map(id=>'#'+id).join(', ')||'—')+'\nЗаняты · '+(ids.join(', ')||'—')
      if(output.textContent!==text)output.textContent=text
    },
  }
}
