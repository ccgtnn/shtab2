import type {Scenario} from './animation/chains'
import type {Arena} from './animation/arena'
import type {Timeline} from './animation/timeline'

export function chainPanel(run:(mode:Scenario)=>void){
  const scenario=document.querySelector<HTMLSelectElement>('#scenario')!
  const interval=document.querySelector<HTMLInputElement>('#interval')!
  const delay=document.querySelector<HTMLElement>('#delay')!
  const debug=document.querySelector<HTMLInputElement>('#debug')!
  const output=document.querySelector<HTMLElement>('#chain-state')!
  const repeat=document.querySelector<HTMLButtonElement>('#repeat-chain')!
  let last:Scenario|undefined
  const label=()=>{delay.textContent=interval.value+' мс'}
  interval.oninput=label
  label()
  function start(mode:Scenario){
    last=mode
    scenario.value=mode
    repeat.disabled=false
    document.querySelector<HTMLDetailsElement>('#tuning')!.open=false
    run(mode)
  }
  document.querySelector<HTMLButtonElement>('#run-chain')!.onclick=()=>start(scenario.value as Scenario)
  repeat.onclick=()=>{if(last)start(last)}
  return {
    debug,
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
