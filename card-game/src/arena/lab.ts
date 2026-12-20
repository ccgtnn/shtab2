import {questPanel} from './questPanel.ts'
import {heroChangePanel} from './heroChangePanel.ts'
import {powerInput} from './powerInput.ts'
import {heroPower} from './heroPower.ts'
import {factionNames,type Faction} from '../domain/factions.ts'
import {touchButton} from './touchButton.ts'
import {deckPicker,type Pair} from './deckPicker.ts'
import {shuffleSource} from '../release/duelDecks.ts'
import {battleCards} from '../workshop/fxDefaults.ts'
import {discoveryCatalog} from './discovery.ts'
import {seedCopyTrial} from './cardCopy.ts'
import {trialEdits,editorUrl} from '../workshop/cardStore.ts'
import {seedEquipment,arenaDeck,trialCard,trialSupport,trialGraves,trialTarget} from './catalog.ts'
import {demos} from './stateDemo.ts'
import {Match} from './match.ts'
import {controls} from './controls.ts'
import {assets} from './assets.ts'
import {view} from './view.ts'
import {selectionFilter,selectedStep} from '../domain/effects/filters.ts'
import {board,device,presets,read,type Options,type Device} from './layout.ts'
import {get,handoffText,showHistory,layoutHud} from './duelUi.ts'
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
let powerUi:ReturnType<typeof powerInput>
let pair:Pair
const pass=get<HTMLDialogElement>('pass')
function handoff(){
  handoffText(pass,match,pair)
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
  const {place,thin}=layoutHud(match,scene,s)
  const {rail,mid,phone}=scene
  get('variant').hidden=!!match.duel
  place('variant',phone?w*.108:rail*.5,phone?mid:mid+48,'switcher')
  get('variant').textContent=thin||rail<142?s.kind+' ↻':s.kind+' · '+presets[s.kind]+' ↻'
  get('variant').setAttribute('aria-label','Раскладка '+presets[s.kind]+'. Показать следующую')
  get('device').textContent=(phone?'Телефон':'ПК')+' · '+w+' × '+h+' · на поле '+scene.settings.ally+' · в руке '+scene.settings.hand
  get('help').textContent=notes[s.kind]+(phone?' · до 5 карт в ряду':'')
  for(const k of kinds)get(k).setAttribute('aria-pressed',String(k===s.kind))
  sync(profile)
  get('practiceLabel').hidden=!!match.duel
  get('heroChange').hidden=!!match.duel
  powerUi(scene,false)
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
    showHistory(info,match)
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
  const library=battleCards(discoveryCatalog(edits))
  const trial=trialCard(library,requested)
  const deck=arenaDeck(library,trial)
  if(trial?.kind==='spell'&&trial.recipe)deck.push({...trial})
  const support=trial?trialSupport(deck,trial,library):undefined
  const art=await assets(deck,library)
  match=new Match(deck,art.style.unit.lifeSpeed,library)
  if(trial){
    const selected=trial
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
  powerUi=powerInput(match,canvas.parentElement!,schedule)
  const select=get<HTMLSelectElement>('practicePower')
  for(const home of Object.keys(factionNames) as Faction[]){
    const p=heroPower(home)
    if(p)select.add(new Option(factionNames[home]+' · '+p.description,home))
  }
  if(trial?.faction&&heroPower(trial.faction))match.practiceHome=trial.faction
  select.value=match.practiceHome
  select.onchange=()=>{if(!match.duel){match.practiceHome=select.value as Faction;schedule()}}
  setup()
  if(!document.documentElement.hasAttribute('data-suite')&&location.protocol==='file:'&&!location.pathname.endsWith('/lab.html'))get('mainMenu').remove()
  update()
  document.querySelector('output')!.hidden=true
  if(location.hash==='#duel'){get('settings').click();get('decks').scrollIntoView({block:'nearest'})}
  heroChangePanel(panel,match,art,draw)
  questPanel(panel,match,schedule)
  new ResizeObserver(schedule).observe(canvas)
}
if(location.hash==='#editor')location.replace(editorUrl())
else start().catch(e=>{document.querySelector('output')!.textContent='Ошибка загрузки';console.error(e)})
