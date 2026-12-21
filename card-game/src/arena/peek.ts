import {observe} from '../ai/simulator.ts'
import type {Match} from './match.ts'

const levels=[0,10,20,25,30,40,50]
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296

// Keep physical hand IDs only. A removed or replaced card cannot reveal its successor.
export function peekTurn(percent:number,draw=random){
  let duel:Match['duel'],turn=-1
  const ids=new Set<number>()
  return (g:Match)=>{
    const d=g.duel!
    if(!percent||!levels.includes(percent)||d.active.seat!==1)return observe(g)
    if(duel!==d||turn!==d.turn){
      duel=d
      turn=d.turn
      ids.clear()
      const pool=d.rival.hand.cards.map(x=>x.id)
      const units=pool.length*percent
      const count=Math.floor(units/100)+Number(units%100>0&&draw()<units%100/100)
      for(let i=0;i<count;i++)ids.add(pool.splice(Math.floor(draw()*pool.length),1)[0])
    }
    return observe(g,ids)
  }
}

export function peekPicker(lobby:HTMLElement){
  const box=lobby.querySelector<HTMLElement>('#difficulty')!
  const select=box.querySelector('select')!
  for(const level of levels)select.add(new Option(level?'Подсмотр · '+level+'%':'Честная игра',String(level)))
  const note=box.querySelector('p')!
  function refresh(){
    note.textContent=Number(select.value)
      ?'В начале каждого хода ИИ видит в среднем '+select.value+'% вашей руки. Карты выбираются случайно и забываются в конце хода.'
      :'ИИ не видит ваших карт в руке.'
  }
  select.onchange=refresh
  refresh()
  box.hidden=false
  return ()=>Number(select.value)
}
