import {markerCapacity,miniLimit} from '../domain/markerLimits.ts'
import {Quests,questEvents,type Objective,type QuestGoal} from '../domain/quests.ts'
import type {Match} from './match.ts'

export function questPanel(panel:HTMLDialogElement,match:Match,update:()=>void){
  const box=panel.querySelector<HTMLDetailsElement>('#quests')!
  const select=(id:string)=>box.querySelector<HTMLSelectElement>('#'+id)!
  const side=select('questSide'),kind=select('questKind'),event=select('questEvent')
  const count=box.querySelector<HTMLInputElement>('#questCount')!
  const oneTurn=box.querySelector<HTMLInputElement>('#questTurn')!
  const list=box.querySelector<HTMLElement>('#questList')!
  const status=box.querySelector<HTMLElement>('[role=status]')!
  const add=box.querySelector<HTMLButtonElement>('#questAdd')!
  const owner=()=>side.value==='ally'?match.arena.ownHero:match.arena.enemyHero
  const title=(item:Objective)=>[item.kind==='quest'?'Квест':'Мини-квест',questEvents[item.event],item.oneTurn?'за ход':'за бой'].join(' · ')
  const quests=new Quests((id,item)=>{
    const hero=id===match.arena.ownHero?'Союзник':'Соперник'
    match.history.step(hero+' · '+title(item)+' · выполнено '+item.required+'/'+item.required)
  })
  match.reactions.quests=quests
  for(const [key,name] of Object.entries(questEvents))event.add(new Option(name,key))
  event.value='summon'
  function refresh(){
    const id=owner(),items=quests.list(id)
    const free=markerCapacity-match.secrets.count(id)
    list.replaceChildren()
    items.forEach((item,index)=>{
      const row=document.createElement('div'),label=document.createElement('span'),remove=document.createElement('button')
      const done=item.progress===item.required
      label.textContent=title(item)+' · '+item.progress+'/'+item.required+(done?' · выполнено':'')+(index>=free?' · знак скрыт':'')
      row.classList.toggle('done',done)
      remove.textContent='×'
      remove.setAttribute('aria-label','Убрать задание '+(index+1))
      remove.onclick=()=>{quests.remove(id,index);refresh();update()}
      row.append(label,remove)
      list.append(row)
    })
    const full=items.filter(x=>x.kind===kind.value).length>=(kind.value==='quest'?1:miniLimit)
    add.disabled=full
    status.textContent=full?(kind.value==='quest'?'Уже есть основной квест. Можно добавить мини-квест.':'Уже есть три мини-квеста.'):
      items.length>=free?'Секреты занимают часть мест. Скрытые задания тоже учитывают события.':''
  }
  function limitTurn(){
    oneTurn.disabled=['power','turnStart','turnEnd'].includes(event.value)
    if(oneTurn.disabled)oneTurn.checked=false
  }
  event.onchange=limitTurn
  kind.onchange=()=>{
    const mini=kind.value==='mini'
    event.value=mini?'cardPlayed':'summon'
    limitTurn()
    oneTurn.checked=mini
    count.value=mini?'2':'3'
    refresh()
  }
  side.onchange=refresh
  box.ontoggle=refresh
  document.getElementById('settings')!.addEventListener('click',refresh)
  add.onclick=()=>{
    if(!count.reportValidity())return
    const goal:QuestGoal={kind:kind.value==='mini'?'mini':'quest',event:event.value as QuestGoal['event'],
      required:count.valueAsNumber,oneTurn:oneTurn.checked}
    if(!quests.add(owner(),goal))return
    refresh()
    update()
  }
  if(location.hash==='#quests'){
    box.open=true
    document.getElementById('settings')!.click()
    box.scrollIntoView({block:'center'})
  }
}
