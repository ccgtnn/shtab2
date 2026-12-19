import type {pairing} from './schedule.ts'
import {Match} from '../arena/match.ts'
import {arenaDeck} from '../arena/catalog.ts'
import {secretStep} from '../arena/secrets.ts'
import {heroPower} from '../arena/heroPower.ts'
import {standard} from './roster.ts'
import {shuffleSource} from '../release/duelDecks.ts'
import {layout,observe,execute,settle,type Action} from '../ai/simulator.ts'
import {adjustment,features,type Model} from '../ai/model.ts'
import {plan} from '../ai/tactics.ts'
import {heroFace} from '../shared/heroFace.ts'

function describe(g:Match,move?:Action){
  if(!move)return 'Конец хода'
  const name=(id:number)=>g.arena.card(id)?.name??'Герой'
  if(move.kind==='attack')return name(move.id)+' → '+name(move.to)
  if(move.kind==='power')return heroPower(g.duel!.active.faction)?.name??'Сила героя'
  const card=g.hand.cards.find(i=>i.id===move.id)!.card
  return secretStep(card)?'Секрет':card.name
}
function frame(g:Match,turn:number,seat:number,text:string){
  const a=g.arena,d=g.duel!
  const players=d.players.map(p=>{
    const side=p===d.active?0:1,h=side?a.enemyHero:a.ownHero
    return {hp:a.shown[h],armor:g.states.get(h).armor??0,face:heroFace(p,p.seat),
      mana:p.hand.mana,max:p.maximum,cards:p.hand.cards.length,
      units:a.row(side).map(id=>({name:a.card(id)?.name,art:a.card(id)?.art,hp:a.shown[id],attack:a.power(id)}))}
  })
  return {turn,seat,text,players}
}
export type Frame=ReturnType<typeof frame>
export function* game(pair:ReturnType<typeof pairing>,bots:(Model|null)[],budget:number,{pool,decks,profiles}=standard){
  const inputs=[profiles[pair.first],profiles[pair.second]]
  const order=[decks[pair.first],decks[pair.second]]
  const score=order.map((d,i)=>adjustment(bots[i===pair.seat?0:1],d,inputs[i]))
  const g=new Match(arenaDeck(pool),100,pool)
  g.random=shuffleSource(String(pair.seed+21827))!
  g.startDuel(order[0].cards,order[1].cards,shuffleSource(String(pair.seed)),order.map(d=>d.faction))
  const a=g.arena,d=g.duel!
  const samples:{x:number[],seat:number,y:number}[]=[]
  const frames:Frame[]=[]
  let moves=0,thinking=0,decisions=0
  if(!settle(g))throw Error('Ошибка начала партии')
  while(!a.closed){
    const {turn,active:{seat}}=d
    if(turn>120||moves++>40)throw Error('Превышен лимит действий · раздача '+pair.seed)
    const b=layout(g),position=observe(g)
    const start=performance.now()
    const line=plan(position,budget,g.secrets.count(a.enemyHero)>0,score[seat])
    if(seat===pair.seat){thinking+=performance.now()-start;decisions++}
    const move=line.steps[0],text=describe(g,move)
    samples.push({x:features(position,inputs[seat]),seat,y:.5})
    if(!move)moves=0
    if(!(move?execute(g,move,b):g.turn())||!settle(g,move))throw Error('Ошибка действия · '+pair.seed+' · '+turn+' · '+text)
    const shot=frame(g,turn,seat,text)
    frames.push(shot)
    yield shot
  }
  const winner=a.shown[a.ownHero]?d.active.seat:a.shown[a.enemyHero]?d.rival.seat:-1
  for(const s of samples)s.y=winner===-1?.5:Number(winner===s.seat)
  return {winner,frames,samples,thinking,decisions}
}
