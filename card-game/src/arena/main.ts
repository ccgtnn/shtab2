import {profiles as playerProfiles} from '../profile/store.ts'
import {trackResults} from '../profile/model.ts'
import {modelPicker} from './modelPicker.ts'
import {powerInput} from './powerInput.ts'
import {deckLook,type DeckLook} from '../shared/deckLook.ts'
import {opponent} from './pve.ts'
import {touchButton} from './touchButton.ts'
import type {Pair} from './deckPicker.ts'
import {shuffleSource} from '../release/duelDecks.ts'
import {battleCards} from '../workshop/fxDefaults.ts'
import {discoveryCatalog} from './discovery.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {arenaDeck} from './catalog.ts'
import {Match} from './match.ts'
import {assets} from './assets.ts'
import {view} from './view.ts'
import {device,read,type Device} from './layout.ts'
import {get,handoffText,showHistory,layoutHud} from './duelUi.ts'
import {openLobby} from './lobby.ts'
import {bounded} from './loading.ts'

const lobby=get('lobby')
const stage=document.querySelector('main')!
const canvas=stage.querySelector('canvas')!
const pass=get<HTMLDialogElement>('pass')
const pause=get<HTMLDialogElement>('pause')
const confirmExit=get<HTMLDialogElement>('confirmExit')
const history=get<HTMLDialogElement>('info')
const start=get<HTMLButtonElement>('duel')
const home=get<HTMLAnchorElement>('mainMenu')
const menuAvailable=document.documentElement.hasAttribute('data-suite')||location.protocol!=='file:'||location.pathname.endsWith('/battle.html')
if(!menuAvailable){home.remove();get('leave').hidden=true}

const pve=new URLSearchParams(location.search).get('mode')==='pve'
const switchMode=get<HTMLAnchorElement>('switchMode')
const otherMode=new URL(location.href)
if(pve)otherMode.searchParams.delete('mode')
else otherMode.searchParams.set('mode','pve')
switchMode.href=otherMode.href
if(pve){
  switchMode.textContent='Играть вдвоём на устройстве'
  document.title=document.title.replace('Локальная партия','Против ИИ')
  lobby.querySelector('h1')!.textContent='Против ИИ'
  lobby.querySelector('.intro')!.textContent='Вы ходите первым. Ваш герой и рука всегда внизу.'
  const labels=lobby.querySelectorAll('.players span')
  labels[0].textContent='Вы'
  labels[1].textContent='Тактический ИИ'
  get('deck1').setAttribute('aria-label','Ваша колода')
  get('deck2').setAttribute('aria-label','Колода ИИ')
}
function profile(d:Device){
  try{return read(localStorage.getItem('voidbreakers.arena.layout.1.'+d),d)}
  catch{return read(null,d)}
}
async function init(){
  const choose=pve?modelPicker(lobby):undefined
  const edits=loadEdits()
  const library=battleCards(discoveryCatalog(edits)),deck=arenaDeck(library)
  const ready=openLobby(lobby,library)
  const art=await bounded(assets([]),20000,'Превышено время загрузки арены')
  const match=new Match(deck,art.style.unit.lifeSpeed,library)
  const record=trackResults(playerProfiles)
  const profiles={phone:profile('phone'),desktop:profile('desktop')}
  let pair:Pair
  let pending=0
  function update(){
    pending=0
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h||stage.hidden||!match.duel)return
    const options=profiles[device(w,h)]
    const automated=!!bot?.active()
    const scene=match.layout(w,h,options,automated)
    const {winnerSeat}=layoutHud(match,scene,options,pve)
    if(pve&&winnerSeat!==undefined)void record(match.duel,winnerSeat).catch(error=>console.warn('Не удалось сохранить результат PvE',error))
    powerUi(scene,automated)
    stage.classList.toggle('automated',automated)
    get('botMove').hidden=!automated||match.arena.closed
    get<HTMLButtonElement>('turn').disabled=automated&&!match.arena.finished
    if(automated&&!match.arena.closed)get('turn').textContent='Ход ИИ'
    draw(scene,options)
  }
  function schedule(){
    if(!pending)pending=requestAnimationFrame(update)
  }
  const looks:DeckLook[]=[]
  const powerUi=powerInput(match,stage,schedule)
  const bot=pve?opponent(match,schedule):undefined
  const draw=view(canvas,art,match,schedule,looks,bot)
  function handoff(){
    draw.pause(true)
    handoffText(pass,match,pair)
    pass.showModal()
  }
  function endBattle(){
    draw.leave()
    bot?.reset()
  }
  function begin(selection:Pair){
    pair=selection
    const [a,b]=pair.decks
    bot?.setEvaluation(choose?.(b))
    looks[0]=deckLook(a.id)
    looks[1]=deckLook(b.id)
    match.startDuel(a.cards,b.cards,shuffleSource(pair.code),[a.faction,b.faction])
    lobby.hidden=true
    stage.hidden=false
    if(pve)draw.pause(false)
    else handoff()
    schedule()
  }
  for(const button of stage.querySelectorAll<HTMLButtonElement>(':scope > button'))touchButton(button)
  pass.oncancel=e=>e.preventDefault()
  pass.querySelector('button')!.onclick=()=>{pass.close();draw.connect();draw.pause(false)}
  get('turn').onclick=()=>{
    if(match.resolving)return
    if(match.arena.closed){endBattle();begin(pair);return}
    if(!bot?.active()&&match.turn()){
      if(!pve&&!match.arena.closed)handoff()
      schedule()
    }
  }
  get('log').onclick=()=>showHistory(history,match)
  history.querySelector<HTMLButtonElement>('.close')!.onclick=()=>history.close()
  get('settings').onclick=()=>{draw.pause(true);pause.showModal()}
  get('resume').onclick=()=>pause.close()
  function resume(){
    if(!stage.hidden&&!pause.open&&!confirmExit.open&&!pass.open)draw.pause(false)
  }
  pause.onclose=confirmExit.onclose=resume
  let leave=false
  function finish(){
    endBattle()
    stage.hidden=true
    confirmExit.close()
    pause.close()
    if(leave){location.assign(home.href);return}
    lobby.hidden=false
    lobby.scrollTop=0
    get('deck1').focus()
  }
  function requestExit(toMenu:boolean){
    leave=toMenu
    if(match.arena.finished){finish();return}
    pause.close()
    confirmExit.showModal()
  }
  get('changeDecks').onclick=()=>requestExit(false)
  if(menuAvailable)get('leave').onclick=()=>requestExit(true)
  get('exit').onclick=finish
  get('stay').onclick=()=>confirmExit.close()
  new ResizeObserver(schedule).observe(canvas)
  stage.querySelector('output')!.hidden=true
  ready(art,begin,pve?()=>draw.connect():undefined)
}
init().catch(error=>{
  console.error(error)
  start.textContent='Повторить загрузку'
  start.disabled=false
  start.onclick=()=>location.reload()
})
