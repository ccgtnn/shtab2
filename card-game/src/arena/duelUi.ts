import type {Pair} from './deckPicker.ts'
import type {Match} from './match.ts'
import type {Board,Options} from './layout.ts'
export const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export function handoffText(pass:HTMLDialogElement,match:Match,pair:Pair){
  const game=match.duel!
  pass.querySelector('h1')!.textContent='Ход '+game.turn
  pass.querySelector('p')!.textContent='Передай устройство игроку '+(game.active.seat+1)+'.'
  if(game.draw==='burn')pass.querySelector('p')!.textContent+=' Рука полна, карта сгорела.'
  if(game.draw==='fatigue')pass.querySelector('p')!.textContent+=' Колода пуста. Усталость '+game.active.fatigue+'.'
  const deck=pair.decks[game.active.seat]
  pass.querySelector('small')!.textContent=deck.name+(pair.code?' · № '+pair.code:'')
}
export function showHistory(info:HTMLDialogElement,match:Match){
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
export function layoutHud(match:Match,scene:Board,s:Options,pve=false){
  const {w,h}=scene
  const {arena}=match
  const outcome=arena.shown[arena.ownHero]?'Победа':arena.shown[arena.enemyHero]?'Поражение':'Ничья'
  const result=get('result')
  let winnerSeat:0|1|null|undefined
  result.hidden=!match.duel||!arena.finished||match.resolving
  get('handLayer').hidden=!result.hidden
  if(match.duel&&!result.hidden){
    const winner=arena.shown[arena.ownHero]?match.duel.active:arena.shown[arena.enemyHero]?match.duel.rival:undefined
    winnerSeat=winner?.seat??null
    result.textContent=!winner?'Ничья':pve?(winner.seat?'Победа ИИ':'Вы победили'):'Победа · Игрок '+(winner.seat+1)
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
  if(scene.activeTop)get('botMove').style.top=mid+'px'
  return {place,thin,winnerSeat}
}
