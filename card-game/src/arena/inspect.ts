import {deltaText,total} from '../domain/effects/groupStats.ts'
import {presenceText} from '../domain/effects/filters.ts'
import {activeAuras} from '../domain/auras.ts'
import {auraText} from '../domain/effects/auraText.ts'
import {describe} from '../domain/effects/runtime.ts'
import {besideCursor} from '../animation/handLayout.ts'
import type {Board} from './layout.ts'
import type {Match} from './match.ts'
import type {Art} from './assets.ts'
import type {Card,RattleAction} from '../domain/cards.ts'
import type {CreatureState} from '../domain/creatureStates.ts'

function rattleAction(r:RattleAction):string{
  if(typeof r==='number')return 'нанесите '+r+' урона герою противника'
  if(r.kind==='returnSelf')return 'верните его в руку игрока, который управлял им перед гибелью'
  if(r.kind==='conditional'){
    return presenceText(r.test)+', '+r.actions.map(rattleAction).join(', затем ')
  }
  if(r.kind==='control'||r.kind==='copyCards'||r.kind==='resurrect'||r.kind==='draw'||r.kind==='hero')return describe(r.step)
  if(r.kind==='random')return 'нанесите '+r.damage+' урона случайному противнику'
  if(r.step)return describe(r.step)
  const {card,count}=r
  return 'призовите '+(count>1?count+' × ':'')+'«'+card.name+'» '+
    card.attack+'/'+card.health+(card.abilities?.taunt?' с Провокацией':'')
}
function rattleText(r:CreatureState['rattle']){
  if(!r)return ''
  if(typeof r==='number')return 'Предсмертный хрип наносит '+r+' урона герою противника.'
  const actions=r.kind==='sequence'?r.actions:[r]
  return 'Предсмертный хрип: '+actions.map(rattleAction).join(', затем ')+'.'
}
export function abilities(s:CreatureState,tribe?:'beast'|'spore'|'void',printed=false){
  const aura=activeAuras(s).map(auraText).join(' ')
  return [...(s.deltas??[]).map(deltaText),tribe==='beast'?'Зверь':tribe==='spore'?'Спора':tribe==='void'?'Порождение':'',aura,s.attackBonus&&'+'+s.attackBonus+' к атаке',s.turnAttack&&'+'+s.turnAttack+' к атаке до конца хода',s.spellPower&&'Урон от заклинаний +'+s.spellPower,s.charge&&'Рывок',
    ...(s.drawMarks??[]).map(m=>'Метка «'+m.name+'» · добор заклинателя после гибели +'+m.amount),
    s.attackOverride&&'Атака равна '+(s.attackOverride.from==='hp'?'текущим':'максимальным')+' ОЗ до конца хода',
    !!s.enemyWardOwners?.length&&'Защита от вражеских заклинаний до начала следующего хода заклинателя',
    s.rush&&'Натиск',s.windfury&&'Неистовство ветра',
    s.silenced&&'Немота',s.taunt&&'Провокация',s.ward&&'Не может быть целью заклинаний',s.divine&&'Божественный щит',s.barrier&&'Неуязвимость',
    !printed&&s.lifesteal&&'Похищение жизни',s.cloak&&'Маскировка',s.freeze&&'Заморозка',!printed&&s.poison&&'Яд',!printed&&s.rebirth&&'Перерождение',
    s.burn?'Горение '+s.burn:'',!printed&&s.armor?'Броня '+s.armor:'',rattleText(s.rattle)]
    .filter(Boolean).join(' · ').replaceAll('. · ','. ')
}

export function cardText(card:Card,printed=false){
  if(card.kind!=='creature')return card.description
  const text=abilities(card.abilities??{},undefined,printed)
    .replace('Неуязвимость','Неуязвимость до конца хода')
  return [card.description,text].filter(Boolean).join(card.recipe&&card.description?.endsWith('.')?' ':' · ')
}

export function unitBox(b:Board,p:{x:number,y:number,r:number}){
  const box=besideCursor(b.hand,p.x,p.y)
  const distance=p.r+12+box.width/2
  const right=p.x+distance,left=p.x-distance
  const y=besideCursor(b.hand,p.x,p.y+box.height/2+12).y
  if(right+box.width/2<=b.w-8)return {...box,x:right,y}
  if(left-box.width/2>=8)return {...box,x:left,y}
  // On portrait screens reserve the wider vertical gap above or below the unit.
  const above=p.y>b.h/2
  const height=Math.min(box.height,Math.max(1,(above?p.y:b.h-p.y)-p.r-20))
  const width=box.width*height/box.height
  return {width,height,x:box.x,y:p.y+(above?-1:1)*(p.r+12+height/2)}
}

// Right press never starts a drag or takes part in selecting an attack target.
export function inspection(canvas:HTMLCanvasElement,match:Match,art:Art){
  let board:Board
  let preview:HTMLCanvasElement|undefined
  let owner:number|undefined
  let menu=false
  function close(){
    preview?.remove()
    preview=undefined
    owner=undefined
  }
  function at(e:MouseEvent){
    const r=canvas.getBoundingClientRect()
    const x=e.clientX-r.left,y=e.clientY-r.top
    if(y>=board.hand.field)return
    for(const side of [0,1] as const)for(const id of match.arena.row(side)){
      const p=match.field.points[id]
      if(p&&Math.hypot(p.x-x,p.y-y)<=p.r)return id
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    menu=false
    if(e.pointerType!=='mouse'||e.button!==2||!e.isPrimary)return
    const id=at(e)
    if(id===undefined)return
    menu=true
    e.preventDefault()
    close()
    owner=id
    const {x,y,width,height}=unitBox(board,match.field.points[id])
    const bonus=match.arena.bonus(id)
    const state=match.states.get(id)
    const text=abilities(state,undefined,true)
    const base=(state.copiedHealth??match.arena.baseHP[id])+(state.growth??0)+total(state.deltas,'health')
    const extra=match.arena.maxHealth(id)-Math.max(1,base)
    preview=art.unitCard(match.arena,id,state,[text,state.growth&&'+'+state.growth+' к здоровью',bonus.attack&&'Аура: +'+bonus.attack+(extra?'/+'+extra:' к атаке'),bonus.charge&&'Рывок от ауры'].filter(Boolean).join(' · '))
    preview.className='unitPreview'
    Object.assign(preview.style,{width:width+'px',height:height+'px',
      transform:'translate('+x+'px,'+y+'px) translate(-50%,-50%)'})
    canvas.parentElement!.append(preview)
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('contextmenu',e=>{
    if(menu||at(e)!==undefined)e.preventDefault()
    menu=false
  })
  window.addEventListener('mouseup',e=>{if(e.button===2)close()},true)
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,close)
  window.addEventListener('blur',close)
  window.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
  document.addEventListener('visibilitychange',close)
  return {layout(b:Board){close();board=b},sync(){if(owner!==undefined&&!match.arena.shown[owner])close()}}
}
