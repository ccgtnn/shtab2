import {Match} from './match.ts'
import {controls} from './controls.ts'
import {assets} from './assets.ts'
import {view} from './view.ts'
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
let counts=''
let restart:'demo'|'profile'|undefined
const kinds=Object.keys(presets) as Options['kind'][]
const notes={A:'Классика · герои по центру',B:'Фланги · герои по краям',C:'Компактная · больше места для отрядов'}
const sync=controls(panel,()=>s,save)
function update(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  profile=device(w,h)
  s=profiles[profile]
  const next=s.ally+'/'+s.hand+'/'+s.foe
  // Reset and replace the renderer's ID list in the same frame.
  if(restart==='demo'||!counts)match.reset(4,10,s.foe)
  else if(restart==='profile'||counts&&counts!==next)match.reset(s.ally,s.hand,s.foe)
  restart=undefined
  counts=next
  scene=match.layout(w,h,s)
  get('turn').textContent=match.arena.closed?'Победа':match.enemyTurn?'Ход врага':'Конец хода'
  get('time').textContent=match.enemyTurn?'00:45':'01:12'
  const {rail,mid,phone}=scene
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
function save(){
  document.querySelector('textarea')!.hidden=true
  try{localStorage.setItem(key(profile),JSON.stringify(s))}catch{}
  schedule()
}
function setup(){
  for(const k of kinds){
    const el=document.createElement('button')
    el.id=k;el.textContent=k+' · '+presets[k]
    el.onclick=()=>{s.kind=k;save()}
    get('modes').append(el)
  }
  get('variant').onclick=()=>{s.kind=kinds[(kinds.indexOf(s.kind)+1)%kinds.length];save()}
  get('settings').onclick=()=>{panel.showModal();panel.scrollTop=0}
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
    info.querySelector('div')!.textContent=match.log.join(' • ')||'Пока нет сыгранных карт.'
    info.showModal()
  }
  get('turn').onclick=()=>{
    if(match.strike||match.shot)return
    if(match.arena.closed){restart='demo';schedule()}
    else if(match.turn())schedule()
  }
}
async function start(){
  const art=await assets()
  match=new Match(art.cards.map(c=>c.instance.card))
  draw=view(canvas,art,match,schedule)
  setup()
  update()
  document.querySelector('output')!.hidden=true
  new ResizeObserver(schedule).observe(canvas)
}
start().catch(e=>{document.querySelector('output')!.textContent='Ошибка загрузки';console.error(e)})
