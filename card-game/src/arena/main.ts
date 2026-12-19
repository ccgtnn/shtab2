import {touchButton} from './touchButton.ts'
import {deckPicker,type Pair} from './deckPicker.ts'
import {shuffleSource} from '../release/duelDecks.ts'
import {discoveryCatalog} from './discovery.ts'
import {seedCopyTrial} from './cardCopy.ts'
import {trialEdits,editorUrl} from '../workshop/cardStore.ts'
import {trialSource} from '../domain/edits.ts'
import {seedEquipment,catalog,trialSupport,trialGraves,trialTarget} from './catalog.ts'
import {demos} from './stateDemo.ts'
import {Match} from './match.ts'
import {controls} from './controls.ts'
import {assets} from './assets.ts'
import {view} from './view.ts'
import {selectionFilter,selectedStep} from '../domain/effects/filters.ts'
import {board,device,presets,read,type Options,type Device} from './layout.ts'
const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.querySelector<T>('#'+id)!
const canvas=document.querySelector('canvas')!
const panel=get<HTMLDialogElement>('panel'),info=get<HTMLDialogElement>('info')
const key=(d:Device)=>'voidbreakers.arena.layout.1.'+d
function load(d:Device){
  try{return read(localStorage.getItem(key(d)),d)}catch{return read(null,d)}
}
const profiles={phone:load('phone'),desktop:load('desktop')}
let profile:Device
let s:Options
let scene:ReturnType<typeof board>
let draw:ReturnType<typeof view>
let match:Match
let pair:Pair
const pass=get<HTMLDialogElement>('pass')
function handoff(){
  const game=match.duel!
  pass.querySelector('h1')!.textContent='Ход '+game.turn
  pass.querySelector('p')!.textContent='Передай устройство игроку '+(game.active.seat+1)+'.'
  if(game.draw==='burn')pass.querySelector('p')!.textContent+=' Рука полна, карта сгорела.'
  if(game.draw==='fatigue')pass.querySelector('p')!.textContent+=' Колода пуста. Усталость '+game.active.fatigue+'.'
  const deck=pair.decks[game.active.seat]
  pass.querySelector('small')!.textContent=deck.name+(pair.code?' · № '+pair.code:'')
  pass.showModal()
  draw.pause(true)
}
let restart:keyof typeof demos|'duel'|'demo'|'profile'|undefined='profile'
const kinds=Object.keys(presets) as Options['kind'][]
const notes={A:'Классика · герои по центру',B:'Фланги · герои по краям',C:'Компактная · больше места для отрядов'}
const sync=controls(panel,()=>s,save)
function update(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  profile=device(w,h)
  s=profiles[profile]
  // Changing devices must never apply a new starting roster to a live battle.
  if(restart==='duel'){
    const [first,second]=pair.decks
    match.startDuel(first.cards,second.cards,shuffleSource(pair.code),[first.faction,second.faction])
    handoff()
  }
  else if(restart==='demo')match.reset(4,10,s.foe)
  else if(restart==='profile')match.reset(s.ally,s.hand,s.foe)
  else if(restart)demos[restart](match)
  restart=undefined
  scene=match.layout(w,h,s)
  const {arena}=match
  const outcome=arena.shown[arena.ownHero]?'Победа':arena.shown[arena.enemyHero]?'Поражение':'Ничья'
  const result=get('result')
  result.hidden=!match.duel||!arena.finished||match.resolving
  get('handLayer').hidden=!result.hidden
  if(match.duel&&!result.hidden){
    const winner=arena.shown[arena.ownHero]?match.duel.active:arena.shown[arena.enemyHero]?match.duel.rival:undefined
    result.textContent=winner?'Победа · Игрок '+(winner.seat+1):'Ничья'
  }
  get('turn').textContent=arena.closed?(match.duel?'Ещё партия':outcome):match.enemyTurn?'Ход врага':'Конец хода'
  get('time').textContent=match.duel?'Ход '+match.duel.turn:match.enemyTurn?'00:45':'01:12'
  const {rail,mid,phone}=scene
  result.style.top=Math.max(36,mid-Math.max(60,h*.095))+'px'
  const place=(id:string,x:number,y:number,k?:'history'|'switcher'|'timer'|'endTurn')=>{
    const el=get(id)
    const scale=k?s[k]/100:1
    const dx=k?s[k+'X' as keyof Options] as number:0
    const dy=k?s[k+'Y' as keyof Options] as number:0
    const rx=el.offsetWidth*scale/2+2,ry=el.offsetHeight*scale/2+2
    el.style.transform='translate(-50%,-50%) scale('+scale+')'
    el.style.left=Math.max(rx,Math.min(w-rx,x+w*dx/100))+'px'
    el.style.top=Math.max(ry,Math.min(h-ry,y+h*dy/100))+'px'
  }
  const thin=phone||h<510
  const inset=thin?22:32
  place('settings',w-inset,inset)
  place('log',phone?inset:rail*.5,phone?inset:mid,'history')
  place('time',phone?w*.30:w-rail*.5,phone?mid:mid-43,'timer')
  place('turn',phone?w*.81:w-rail*.5,mid,'endTurn')
  get('variant').hidden=!!match.duel
  place('variant',phone?w*.108:rail*.5,phone?mid:mid+48,'switcher')
  get('variant').textContent=thin||rail<142?s.kind+' ↻':s.kind+' · '+presets[s.kind]+' ↻'
  get('variant').setAttribute('aria-label','Раскладка '+presets[s.kind]+'. Показать следующую')
  get('device').textContent=(phone?'Телефон':'ПК')+' · '+w+' × '+h+' · на поле '+scene.settings.ally+' · в руке '+scene.settings.hand
  get('help').textContent=notes[s.kind]+(phone?' · до 5 карт в ряду':'')
  for(const k of kinds)get(k).setAttribute('aria-pressed',String(k===s.kind))
  sync(profile)
  draw(scene,s)
}
let pending=0
function schedule(){
  if(!pending)pending=requestAnimationFrame(()=>{pending=0;update()})
}
function save(field?:string){
  if(field==='ally'||field==='hand'||field==='foe')restart='profile'
  document.querySelector('textarea')!.hidden=true
  try{localStorage.setItem(key(profile),JSON.stringify(s))}catch{}
  if(field?.startsWith('aim')||field?.startsWith('strike')||field==='attackStyle'||field==='spellStyle'){
    Object.assign(scene.settings,s)
    sync(profile)
    return
  }
  schedule()
}
function setup(){
  document.querySelectorAll<HTMLButtonElement>('main > button').forEach(touchButton)
  for(const k of kinds){
    const el=document.createElement('button')
    el.id=k;el.textContent=k+' · '+presets[k]
    el.onclick=()=>{s.kind=k;save()}
    get('modes').append(el)
  }
  get('variant').onclick=()=>{s.kind=kinds[(kinds.indexOf(s.kind)+1)%kinds.length];save()}
  get('settings').onclick=()=>{draw.pause(true);panel.showModal();panel.scrollTop=0}
  panel.addEventListener('close',()=>draw.pause(pass.open))
  for(const key of Object.keys(demos) as (keyof typeof demos)[]){
    get(key).onclick=()=>{restart=key;panel.close();schedule()}
  }
  deckPicker(panel,match,selection=>{
    pair=selection
    restart='duel'
    panel.close()
    schedule()
  })
  pass.oncancel=e=>e.preventDefault()
  pass.querySelector('button')!.onclick=()=>{pass.close();draw.connect();draw.pause(false)}
  get('restart').onclick=()=>{restart='demo';panel.close();schedule()}
  get('full').onclick=()=>{restart='profile';Object.assign(s,{ally:7,foe:7,hand:10,back:10});save()}
  get('reset').onclick=()=>{restart='profile';Object.assign(s,read(null,profile));save()}
  get('copy').onclick=async()=>{
    const el=document.querySelector('textarea')!
    el.hidden=false;el.value=JSON.stringify({profile,settings:s},null,2);el.select()
    try{await navigator.clipboard.writeText(el.value)}catch{document.execCommand('copy')}
  }
  for(const d of [info,panel]){
    d.querySelector<HTMLButtonElement>('.close')!.onclick=()=>d.close()
    d.onclick=e=>{if(e.target===d&&!(e.clientX>=d.offsetLeft&&e.clientX<=d.offsetLeft+d.offsetWidth&&e.clientY>=d.offsetTop&&e.clientY<=d.offsetTop+d.offsetHeight))d.close()}
  }
  get('log').onclick=()=>{
    info.querySelector('h1')!.textContent='История ходов'
    const list=info.querySelector('div')!
    list.replaceChildren()
    for(const {title,lines} of match.history.sections()){
      if(title){
        const heading=document.createElement('h2')
        heading.textContent=title
        list.append(heading)
      }
      for(const line of lines){
        const row=document.createElement('p')
        row.textContent=line
        list.append(row)
      }
    }
    if(!list.childElementCount)list.textContent='Пока нет сыгранных карт.'
    info.showModal()
    list.scrollTop=0
  }
  get('turn').onclick=()=>{
    if(match.resolving)return
    if(match.arena.closed){restart=match.duel?'duel':'demo';schedule()}
    else if(match.turn()){
      if(match.duel&&!match.arena.closed)handoff()
      update()
    }
  }
}
async function start(){
  const edits=trialEdits()
  const requested=new URLSearchParams(location.search).get('test')
  const source=requested?trialSource(requested,edits):undefined
  const deck=catalog(edits,source,requested)
  const trial=source&&deck.find(c=>c.cardId===source)
  if(trial&&trial.kind==='spell'&&trial.recipe)deck.push({...trial})
  const library=discoveryCatalog(edits)
  const support=trial?trialSupport(deck,trial,library):undefined
  const art=await assets(deck,library)
  match=new Match(deck,art.style.unit.lifeSpeed,library)
  if(requested){
    const selected=deck.find(c=>c.cardId===source)
    if(!selected)throw Error('Карта не найдена')
    restart=undefined
    match.reset(2,0,4)
    seedEquipment(match,selected)
    for(const entry of trialGraves(deck,selected,match.arena)){
      match.graveyard.push(entry)
      match.history.step("Пробный бой · кладбище · "+entry.card.name)
    }
    const step=selectedStep(selected.recipe)
    const filter=selectionFilter(selected.recipe)??(step&&'if' in step&&step.if==='matches'?step.test:undefined)??
      selected.recipe?.effects.find(e=>e.requires)?.requires??selected.recipe?.effects[0]?.price?.test
    const id=trialTarget(match,filter)
    if(step&&'action' in step&&step.action==='cleanse'){
      match.states.grant(id,{attackBonus:2,growth:2,...(filter?.burning===false?{}:{burn:2})})
    }
    if(step&&'action' in step&&step.action==='freezeGroup'&&step.frozenDamage){
      for(const target of match.arena.row(1).slice(0,2))match.states.freeze(target)
    }
    if(selected.recipe?.effects.some(e=>e.steps.some(s=>'action' in s&&s.action==='control'&&s.target==='randomEnemyUnit'&&s.preferWounded)))
      match.arena.hurt(id,1)
    if(step&&'action' in step&&step.action==='draw'&&step.target==='deck'&&step.frozenBonus)match.states.freeze(id)
    if(filter?.frozen)match.states.freeze(id)
    if(filter?.burning)match.states.grant(id,{burn:2})
    if(support?.wound||step&&'action' in step&&step.action==='sequence'&&step.steps.some(s=>s.op==='heal'||s.op==='allies')){
      match.arena.hurt(match.arena.row(0)[1],3)
    }
    if(filter?.health==='wounded')match.arena.hurt(id,1)
    if(selected.recipe?.effects.some(e=>e.steps.some(s=>'action' in s&&s.action==='heal')))match.arena.hurtHero(match.arena.ownHero,15)
    if(step&&'action' in step&&step.action==='secret'){
      const hero=match.arena.ownHero
      match.states.grant(hero,{armor:0})
      match.arena.hurtHero(hero,Math.max(0,match.arena.shown[hero]-step.threshold-2))
    }
    if(support?.woundHero)match.arena.hurtHero(match.arena.ownHero,6)
    match.hand.setMana(10)
    match.hand.add(selected)
    // Separate objects provide independent card surfaces in the trial hand.
    if(selected.recipe&&selected.kind==='spell'){
      const copy=deck.find(c=>c!==selected&&c.recipe&&c.cardId===selected.cardId)
      if(copy)match.hand.add(copy)
    }
    for(const card of support?.hand??[])match.hand.add(card)
    match.prepareReserve()
    seedCopyTrial(match,selected)
  }
  draw=view(canvas,art,match,schedule)
  setup()
  if(location.protocol==='file:'&&!location.pathname.endsWith('/battle.html'))get('mainMenu').remove()
  update()
  document.querySelector('output')!.hidden=true
  if(location.hash==='#duel'){get('settings').click();get('decks').scrollIntoView({block:'nearest'})}
  new ResizeObserver(schedule).observe(canvas)
}
if(location.hash==='#editor')location.replace(editorUrl())
else start().catch(e=>{document.querySelector('output')!.textContent='Ошибка загрузки';console.error(e)})
