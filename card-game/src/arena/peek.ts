import {levels} from '../ai/peek.ts'
export {peekTurn} from '../ai/peek.ts'

export function peekPicker(lobby:HTMLElement){
  const box=lobby.querySelector<HTMLElement>('#difficulty')!
  const select=box.querySelector('select')!
  for(const level of levels)select.add(new Option(level?'Подсмотр · '+level+'%':'Честная игра',String(level)))
  const label=box.querySelector<HTMLElement>('#rememberPeek')!
  const remember=label.querySelector('input')!
  const note=box.querySelector('p')!
  function refresh(){
    label.hidden=!Number(select.value)
    note.textContent=Number(select.value)
      ?'В начале каждого хода ИИ видит в среднем '+select.value+'% вашей руки. '+(remember.checked?'Запоминает увиденные карты, пока они в руке.':'Забывает их в конце хода.')
      :'ИИ не видит ваших карт в руке.'
  }
  select.onchange=remember.onchange=refresh
  refresh()
  box.hidden=false
  return ()=>({percent:Number(select.value),memory:remember.checked})
}
