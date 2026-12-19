import {deckLook,type DeckLook} from '../shared/deckLook.ts'
import {touchButton} from './touchButton.ts'
import {deckPicker,type Pair} from './deckPicker.ts'
import {shuffleSource} from '../release/duelDecks.ts'
import {discoveryCatalog} from './discovery.ts'
import {loadEdits} from '../workshop/cardStore.ts'
import {catalog} from './catalog.ts'
import {Match} from './match.ts'
import {assets} from './assets.ts'
import {view} from './view.ts'
import {device,read,type Device} from './layout.ts'
import {get,handoffText,showHistory,layoutHud} from './duelUi.ts'
import {heroFace} from './heroHud.ts'
import {factionNames} from '../domain/factions.ts'

const lobby=get('lobby')
const stage=document.querySelector('main')!
const canvas=stage.querySelector('canvas')!
const pass=get<HTMLDialogElement>('pass')
const pause=get<HTMLDialogElement>('pause')
const confirmExit=get<HTMLDialogElement>('confirmExit')
const history=get<HTMLDialogElement>('info')
const start=get<HTMLButtonElement>('duel')
const home=get<HTMLAnchorElement>('mainMenu')
const menuAvailable=location.protocol!=='file:'||location.pathname.endsWith('/battle.html')
if(!menuAvailable){home.remove();get('leave').hidden=true}

function profile(d:Device){
  try{return read(localStorage.getItem('voidbreakers.arena.layout.1.'+d),d)}
  catch{return read(null,d)}
}
async function init(){
  const edits=loadEdits()
  const deck=catalog(edits),library=discoveryCatalog(edits)
  const art=await assets(deck,library)
  const match=new Match(deck,art.style.unit.lifeSpeed,library)
  const profiles={phone:profile('phone'),desktop:profile('desktop')}
  let pair:Pair
  let pending=0
  function update(){
    pending=0
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h||stage.hidden||!match.duel)return
    const options=profiles[device(w,h)]
    const scene=match.layout(w,h,options)
    layoutHud(match,scene,options)
    draw(scene,options)
  }
  function schedule(){
    if(!pending)pending=requestAnimationFrame(update)
  }
  const looks:DeckLook[]=[]
  const draw=view(canvas,art,match,schedule,looks)
  function handoff(){
    draw.pause(true)
    handoffText(pass,match,pair)
    pass.showModal()
  }
  function begin(selection:Pair){
    pair=selection
    const [a,b]=pair.decks
    looks[0]=deckLook(a.id)
    looks[1]=deckLook(b.id)
    match.startDuel(a.cards,b.cards,shuffleSource(pair.code),[a.faction,b.faction])
    lobby.hidden=true
    stage.hidden=false
    handoff()
    schedule()
  }
  deckPicker(lobby,match,begin,(seat,choice)=>{
    const label=get('deck'+(seat+1)).closest('label')!
    const portrait=label.querySelector('canvas')!
    const face=heroFace({seat,faction:choice.faction??'neutral'},seat)
    const img=art.heroImages.get(face)!
    const size=Math.min(img.width,img.height)
    portrait.getContext('2d')!.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,256,256)
    label.querySelector('strong')!.textContent=choice.faction?factionNames[choice.faction]:'Классика'
  })
  for(const button of stage.querySelectorAll<HTMLButtonElement>(':scope > button'))touchButton(button)
  pass.oncancel=e=>e.preventDefault()
  pass.querySelector('button')!.onclick=()=>{pass.close();draw.connect();draw.pause(false)}
  get('turn').onclick=()=>{
    if(match.resolving)return
    if(match.arena.closed){begin(pair);return}
    if(match.turn()){
      if(!match.arena.closed)handoff()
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
  start.disabled=false
  start.textContent='Начать партию'
}
init().catch(error=>{
  console.error(error)
  start.textContent='Повторить загрузку'
  start.disabled=false
  start.onclick=()=>location.reload()
})
