import type {Miss} from '../ai/replay.ts'
import {setupBenchmark} from './benchmark.ts'
import {actions,type Action} from '../ai/simulator.ts'
import {challenges,groups} from './challenges.ts'
import {beginPuzzle,type Challenge} from './puzzles.ts'
import {drawBoard,control} from './puzzleBoard.ts'
import {recordProgress,score} from './progress.ts'

const get=(id:string)=>document.getElementById(id)!
const source=(m:Action)=>m.kind==='power'?'power':(m.kind==='attack'?'a':'c')+m.id
const aim=(m:Action)=>'to' in m?m.to:-1

export function setupChallenges(){
  const updateScores=setupBenchmark()
  const list=get('challenge') as HTMLSelectElement
  const finish=get('finish') as HTMLButtonElement
  const clue=get('clue') as HTMLDetailsElement
  const instruction=get('instruction'),confirm=get('confirm')
  let task=challenges[0],run:ReturnType<typeof beginPuzzle>|undefined,saved=true
  let review:Challenge|undefined
  let legal:Action[]=[],choices:Action[]=[]
  function tab(show:boolean){
    get('training').hidden=show
    get('challenges').hidden=!show
    get('tasks').setAttribute('aria-pressed',String(show))
    get('bots').setAttribute('aria-pressed',String(!show))
    if(show&&!run)reset()
  }
  get('tasks').onclick=()=>tab(true)
  get('bots').onclick=()=>tab(false)
  for(const {title,tasks} of groups){
    const group=document.createElement('optgroup')
    group.label=title
    for(const p of tasks)group.append(new Option((challenges.indexOf(p)+1)+'. '+p.title+' · '+p.level))
    list.append(group)
  }
  function reset(restored?:ReturnType<typeof beginPuzzle>){
    task=challenges[list.selectedIndex]??review!
    run=restored??beginPuzzle(task)
    clue.open=false
    clue.querySelector('p')!.textContent=task.hint
    get('goal').textContent=task.goal==='win'?'Победите за этот ход':'Зачистите поле врага за ход'
    refresh()
  }
  function refresh(){
    const r=run!,s=score(task.id)
    const count=challenges.filter(p=>score(p.id).wins).length
    get('progress').textContent='Решено '+count+' из '+challenges.length+' · Попыток '+s.tries+
      ' · Побед '+s.wins+(s.best?' · Лучшее число действий '+s.best:'')+(saved?'':' · Только в этой вкладке')
    if(task===review)get('progress').textContent='Разбор партии · без записи в статистику головоломок'
    legal=r.done()?[]:actions(r.g)
    finish.disabled=r.done()
    get('next').hidden=!r.solved()||task===review
    choose([],r.solved()?'Задача решена! Действий — '+r.count:r.done()?'Цель не достигнута. Попробуйте ещё раз.':
      legal.length?'Выберите карту или бойца с бирюзовой рамкой.':'Действий больше нет. Завершите ход или начните заново.')
  }
  function commit(move?:Action){
    const r=run!
    if(r.done())return
    const first=!r.count
    if(move)r.play(move)
    else r.finish()
    if(task!==review&&(first||r.solved()))saved=recordProgress(task.id,first,r.solved()?r.count:0)
    if(task!==review&&r.solved())updateScores()
    refresh()
  }
  function choose(moves:Action[],text:string){
    choices=moves
    instruction.textContent=text
    confirm.replaceChildren()
    if(moves.length){
      if(moves.some(m=>aim(m)!==-1))instruction.append(' Выберите цель в золотой рамке.')
      else offer(moves)
      confirm.append(control('Отмена',refresh))
    }
    drawBoard(run!.g,new Set(legal.map(source)),new Set(moves.map(aim)),moves.length?source(moves[0]):'',pick)
  }
  function offer(moves:Action[]){
    for(const m of moves)confirm.append(control(m.kind==='summon'&&moves.length>1?'Место '+(m.slot+1):'Применить',()=>commit(m)))
  }
  function pick(key:string,name:string,info:string,id?:number){
    if(run!.done())return
    const hits=choices.filter(m=>aim(m)===id)
    if(hits.length===1)return commit(hits[0])
    if(hits.length>1){choose([],name+' · Выберите место призыва');offer(hits);confirm.append(control('Отмена',refresh));return}
    const moves=legal.filter(m=>source(m)===key)
    choose(moves,[name,info,moves.length?'':'Сейчас недоступно'].filter(Boolean).join(' · '))
  }
  list.onchange=()=>reset()
  finish.onclick=()=>commit()
  get('retry').onclick=()=>reset()
  get('next').onclick=()=>{list.selectedIndex=(list.selectedIndex+1)%challenges.length;reset()}
  return (miss:Miss)=>{
    const title='Разбор · партия '+miss.game+' · ход '+miss.turn
    const next:Challenge={id:'review',title,level:'',goal:'win',set:'exam',position:miss.position,hint:miss.steps.join(' → ')}
    const restored=beginPuzzle(next)
    review=next
    if(list.length>challenges.length)list.remove(challenges.length)
    list.add(new Option(title))
    list.selectedIndex=challenges.length
    reset(restored)
    tab(true)
    get('tasks').scrollIntoView({block:'start'})
  }
}
