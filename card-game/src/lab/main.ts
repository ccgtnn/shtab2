import {peekControls} from './peekControls.ts'
import {casesFor,type Case} from './lessons.ts'
import {showReviews} from './reviewView.ts'
import {showLeague} from './leagueView.ts'
import {rounds} from './league.ts'
import {champion,recordSelection} from '../ai/champions.ts'
import {showSelections} from './selectionView.ts'
import {choices,profileControls} from './profileControls.ts'
import {setupChallenges} from "./challengeView.ts"
import {archive,empty,loadArchive,title,type Entry} from '../ai/archive.ts'
import {validate} from '../ai/model.ts'
import {artPath,artIds} from '../domain/gallery.ts'
import {trainingSeed} from './training.ts'
import {profiles,scheduled} from './schedule.ts'
import type {EventData,Job} from './worker.ts'
import type {Frame} from './series.ts'

const get=(id:string)=>document.getElementById(id)!
const button=(id:string)=>get(id) as HTMLButtonElement
const select=(id:string)=>get(id) as HTMLSelectElement
const number=(id:string)=>Number(select(id).value)
const say=(text:string)=>get('phase').textContent=text
const config=get('config') as HTMLFieldSetElement
const run=button('run'),stop=button('stop'),mode=select('mode'),left=select('left'),right=select('right')
const peeking=peekControls(mode)
const seek=get('seek') as HTMLInputElement,play=button('play')
const file=get('file') as HTMLInputElement
let state=empty(),worker:Worker|undefined,paused=false,started=0,completed=0,pauseAt=0
let frames:Frame[]=[],labels:string[]=[],timer=0,recording=''
let saves=Promise.resolve()
let cases:Case[][]=[]
const decisions=get('decisions') as HTMLInputElement
function comparisonControls(){
  const hidden=mode.value!=='paths'&&mode.value!=='train'
  get('decisionLabel').hidden=hidden
  get('comparisonLabel').hidden=hidden||!decisions.checked
  const method=select('comparison').value
  get('rolloutHint').hidden=get('comparisonLabel').hidden||method==='short'
  get('priorityHint').hidden=get('comparisonLabel').hidden||method!=='priority'
}
decisions.onchange=select('comparison').onchange=comparisonControls
const lessons=get('lessons') as HTMLInputElement
const chosen=(s:HTMLSelectElement)=>state.models.find(m=>m.id===s.value)
const nextId=()=>1+Number(state.models.at(-1)?.id??0)
for(const id of ['a','b']){
  select(id).add(new Option('Ротация','-1'))
  profiles.forEach(({name},i)=>select(id).add(new Option(name,String(i))))
}
function controls(){
  const training=mode.value!=='match'
  const {batch}=profileControls(chosen(left),chosen(right))
  peeking.refresh()
  const count=batch?cases.reduce((n,list)=>n+list.length,0):cases[number('a')]?.length??0
  comparisonControls()
  get('lessonLabel').hidden=mode.value!=='paths'||!count
  get('lessonCount').textContent='Учиться на ошибках · позиций '+count
  if(!frames.length&&!worker)preview()
  config.disabled=!!worker
  button('export').disabled=!!worker||!chosen(left)
  button('import').disabled=!!worker
  run.disabled=false
  run.textContent=worker?paused?'Продолжить':'Пауза':mode.value==='league'?'Начать турнир':batch?'Обучить все 16':training?'Начать обучение':'Начать серию'
  stop.hidden=!worker
  const entry=chosen(left)
  button('qualify').hidden=mode.value!=='paths'||batch||!entry?.model.path
  button('qualify').disabled=!!worker||entry===champion(state,entry?.model.path??'')
  get('gen').textContent=mode.value==='league'?'—':String(entry?.model.generation??0)
  get('size').textContent=entry&&mode.value!=='league'?(new Blob([JSON.stringify(entry.model)]).size/1024).toFixed(1)+' КБ':'—'
}
function refresh(id?:string){
  cases=profiles.map(p=>casesFor(state.reviews??[],p.id))
  choices(state,id)
  controls()
  showReviews(state,openReview)
  showSelections(state)
  showLeague(state)
  get('games').textContent=String(state.games)
  get('positions').textContent=String(state.positions)
  const chart=get('chart'),reports=get('reports')
  chart.replaceChildren()
  reports.replaceChildren()
  if(!state.history.length)reports.textContent='Здесь появятся результаты контрольных матчей и соревнований.'
  for(const [i,r] of state.history.slice(-20).entries()){
    const percent=Math.round(100*r.w/(r.w+r.l+r.d))
    const bar=document.createElement('div'),fill=document.createElement('em')
    bar.textContent=percent+'%'
    bar.title=r.label+' / '+r.opponent
    fill.style.height=Math.max(2,percent*.75)+'px'
    bar.append(fill)
    bar.append(String(state.history.length-Math.min(20,state.history.length)+i+1))
    chart.append(bar)
    const detail=document.createElement('details'),summary=document.createElement('summary')
    summary.textContent=(state.history.length-Math.min(20,state.history.length)+i+1)+'. '+bar.title+'　·　'+[r.w,r.l,r.d].join(' / ')+'　·　'+percent+'%'
    detail.append(summary)
    const note=document.createElement('p')
    note.textContent='Код '+r.seed+' · поиск '+r.budget+' · '+(r.thinking/r.decisions).toFixed(1)+' мс на решение · '+Object.entries(r.byDeck).map(([deck,v])=>deck+' '+v.join('/')).join(' · ')
    detail.append(note)
    reports.prepend(detail)
  }
}
function persist(){
  const snapshot=structuredClone(state)
  const write=saves.then(async()=>{await archive(snapshot)})
  saves=write.catch(()=>{get('storage').hidden=false})
  return write
}
function portrait(art:string|undefined,hp:number,attack?:number){
  const el=document.createElement('div')
  el.className=attack===undefined?'portrait':'unit'
  const file=art&&(artIds.has(art)||['serafina','irga'].includes(art))?artPath(art):
    art==='fireball'?'fire/fire-core.jpg':art==='spark'?'lightning/lightning-flash.jpg':
    art==='bolt'?'lightning/lightning-streak.jpg':'lightning/lightning-orb.jpg'
  el.style.backgroundImage='url("'+import.meta.env.BASE_URL+'art/'+file+'")'
  for(const n of [hp,attack])if(n!==undefined){
    const tag=document.createElement('i')
    tag.textContent=String(n)
    el.append(tag)
  }
  return el
}
function preview(){
  const special=mode.value==='paths',batch=special&&number('a')<0
  const seed=Math.max(1,Math.floor(number('seed')||1))
  const first=mode.value==='match'?seed:trainingSeed(seed,number('count'))
  const league=mode.value==='league'
  const opening=league?rounds(seed)[0][0]:undefined
  const pair=opening?scheduled(0,opening.seed,opening.a,opening.b,true):scheduled(0,first,batch?0:number('a'),number('b'),
    special||select('a').disabled||select('b').disabled)
  for(const [i,key] of [pair.first,pair.second].entries()){
    const profile=profiles[key]
    const hero=document.createElement('div')
    hero.className='hero'
    const name=document.createElement('strong')
    const entry=league||special&&(batch||i&&pair.first!==pair.second)?champion(state,profile.id):chosen(i&&mode.value==='match'?right:left)
    name.textContent=profile.name+' · '+title(entry)
    hero.append(name,portrait(profile.face,30))
    get(i?'upper':'lower').replaceChildren(hero)
  }
}
config.oninput=()=>{if(!frames.length&&!worker)preview()}
function draw(index:number){
  const f=frames[index]
  if(!f)return
  seek.value=String(index)
  get('turn').textContent='Ход '+f.turn
  get('action').textContent=(f.seat?'↑ ':'↓ ')+f.text
  f.players.forEach((p,i)=>{
    const hero=document.createElement('div'),row=document.createElement('div')
    hero.className='hero'
    row.className='row'
    const name=document.createElement('strong')
    name.textContent=labels[i]
    hero.append(name,'Мана '+p.mana+'/'+p.max,portrait(p.face,p.hp),'Броня '+p.armor+' · Карт '+p.cards)
    for(const unit of p.units){
      const el=portrait(unit.art,unit.hp,unit.attack)
      el.title=unit.name??''
      row.append(el)
    }
    get(i?'upper':'lower').replaceChildren(hero,row)
  })
}
function halt(){
  clearInterval(timer)
  timer=0
  play.textContent='Повтор'
}
function finish(message:string){
  worker?.terminate()
  worker=undefined
  paused=false
  controls()
  if(mode.value==='league')showLeague(state)
  say(message)
  play.disabled=seek.disabled=!frames.length
}
function receive(data:EventData){
  if(data.kind==='rollout'){
    if(!paused)say('Доигрывание · партия '+data.game+'/'+data.total)
    return
  }
  if(data.kind==='pairs'){
    const result=get('decisionResult')
    result.hidden=false
    const s=data.stats
    result.textContent=(s?'Доиграно вариантов за цикл — '+s.checked+'. Изменений исхода — '+s.changed+
      ', улучшений — '+s.improved+'. ':'')+'Пар решений в последнем обучающем наборе — '+data.count
    if(data.priority){
      const {before,after,corrections}=data.priority
      result.textContent+=data.count?'. Исправлений в наборе — '+corrections+
        '. Сеть выше оценила более успешный вариант до обучения в '+before+' из '+data.count+' пар, после — в '+after+' из '+data.count+'.':
        '. Нет пар для приоритетного обучения.'
    }
    return
  }
  if(data.kind==='exhibition'){
    const result=get('peekResult')
    result.hidden=false
    result.textContent=data.summary
    return
  }
  if(data.kind==='lessons'){
    if(!paused)say(data.profile+' · проверка исправлений')
    return
  }
  if(data.kind==='review'){
    if(!paused)say('Разбор партии '+data.game+'/'+data.total)
    return
  }
  if(data.kind==='table')return showLeague(state,data.result)
  if(data.kind==='error')return finish(data.message)
  if(data.kind==='done')return finish('Серия завершена')
  if(data.kind==='save'){
    if(data.review)state.reviews=[...(state.reviews??[]),data.review].slice(-10)
    if(data.result)state.leagues=[...(state.leagues??[]),data.result].slice(-10)
    if(data.model){
      state.models.push(data.model)
      state.nextSeed=1+(data.nextSeed!-1)%99999999
      select('seed').value=String(state.nextSeed)
    }
    if(data.selection)recordSelection(state,data.selection)
    state.games+=data.games
    state.positions+=data.positions
    state.history.push(...data.reports)
    completed+=data.games
    get('speed').textContent=(60000*completed/Math.max(1,performance.now()-started)).toFixed(1)
    refresh(data.selection&&data.model&&number('a')>=0?undefined:data.model?.id??left.value)
    persist()
    return
  }
  const key=[data.phase,data.pair.seed,data.pair.seat].join('/')
  if(recording!==key){frames=[];recording=key}
  labels=data.names
  if(data.replay)frames=data.replay
  frames.push(data.frame)
  seek.max=String(frames.length-1)
  draw(frames.length-1)
  if(!paused)say(data.phase+' · '+data.n+'/'+data.total)
}
button('qualify').onclick=()=>start(true)
run.onclick=()=>start(false)
function start(check:boolean){
  if(worker){
    paused=!paused
    if(paused){pauseAt=performance.now();say('На паузе')}
    else{started+=performance.now()-pauseAt;say('Продолжаем…')}
    worker.postMessage(paused)
    controls()
    return
  }
  const seed=check?1:number('seed')
  if(!Number.isInteger(seed)||seed<1||seed>99999999)return say('Код раздачи от 1 до 99 999 999')
  halt()
  get('decisionResult').hidden=true
  get('peekResult').hidden=true
  recording=''
  frames=[]
  seek.disabled=play.disabled=true
  started=performance.now()
  completed=0
  if(mode.value==='league')showLeague(state,{code:seed,budget:number('budget'),players:[],matches:[]})
  say('Запуск симулятора…')
  const job:Job={
    decisions:!check&&(mode.value==='paths'||mode.value==='train')&&decisions.checked,
    rollout:select('comparison').value!=='short',
    priority:select('comparison').value==='priority',
    peeks:peeking.read(),cases:!check&&mode.value==='paths'&&lessons.checked?cases:[],
    review:(get('review') as HTMLInputElement).checked,used:state.selections?.map(s=>s.rounds[0].seed)??[],
    mode:check?'qualify':mode.value as Job['mode'],parents:profiles.map(p=>champion(state,p.id)),
    seed,count:number('count'),cycles:number('cycles'),
    budget:number('budget'),a:number('a'),b:number('b'),left:chosen(left),right:chosen(right),id:nextId()}
  worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
  worker.onmessage=({data})=>receive(data)
  worker.onerror=()=>finish('Ошибка запуска симулятора')
  worker.postMessage(job)
  controls()
}
stop.onclick=()=>finish(mode.value==='league'?'Турнир остановлен · неполные результаты отброшены':'Остановлено · сохранены завершённые циклы')
seek.oninput=()=>{halt();draw(Number(seek.value))}
play.onclick=()=>{
  if(timer)return halt()
  if(seek.value===seek.max)draw(0)
  play.textContent='Пауза'
  timer=window.setInterval(()=>{
    draw(Number(seek.value)+1)
    if(seek.value===seek.max)halt()
  },700)
}
mode.onchange=choicesChanged
select('a').onchange=()=>{if(mode.value==='paths')choicesChanged()}
function choicesChanged(){
  get('decisionResult').hidden=true
  get('peekResult').hidden=true
  choices(state)
  controls()
}
left.onchange=right.onchange=controls
button('export').onclick=()=>{
  const entry=chosen(left)!
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(entry.model)],{type:'application/json'}))
  a.download='VoidBreakers-AI-'+entry.id+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
button('import').onclick=()=>file.click()
file.onchange=async()=>{
  const f=file.files?.[0]
  if(!f)return
  try{
    if(f.size>1000000)throw Error('Размер файла превышает 1 МБ')
    const model=validate(JSON.parse(await f.text()))
    if(worker)return say('Завершите серию перед импортом')
    const entry:Entry={id:String(nextId()),model}
    mode.value=model.path?'paths':'train'
    if(model.path)select('a').value=String(profiles.findIndex(p=>p.id===model.path))
    state.models.push(entry)
    refresh(entry.id)
    say('Сохранение модели…')
    const saved=await persist().then(()=>true,()=>false)
    if(!worker&&state.models.at(-1)===entry)
      say(saved?'Модель импортирована':'Модель доступна только в этой вкладке. Не удалось сохранить.')
  }catch{say('Файл повреждён или несовместим')}
  file.value=''
}
loadArchive().then(saved=>{
  state=saved
  if(saved.nextSeed)select('seed').value=String(saved.nextSeed)
  say('Готово к запуску')
})
  .catch(()=>{get('storage').hidden=false;say('Временная сессия')})
  .finally(()=>refresh(state.models.at(-1)?.id))
const openReview=setupChallenges()
