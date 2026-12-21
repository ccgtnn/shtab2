import type {Evaluation} from '../ai/priorities.ts'
import {decision} from './decisions.ts'
import {matchView,type Peeks} from './matchPeek.ts'
import type {pairing} from './schedule.ts'
import type {Match} from '../arena/match.ts'
import {maxCommands,maxTurns,recording,restore} from './positions.ts'
import {secretStep} from '../arena/secrets.ts'
import {heroPower} from '../arena/heroPower.ts'
import {playDecks} from '../release/duelDecks.ts'
import {layout,observe,execute,settle,type Action} from '../ai/simulator.ts'
import {adjustment,features,type Sample,type Model} from '../ai/model.ts'
import {plan} from '../ai/tactics.ts'
import {heroFace} from '../shared/heroFace.ts'

const decks=playDecks([])
export function describe(g:Match,move?:Action,detail=false){
  if(!move)return 'Конец хода'
  const a=g.arena
  function name(id:number){
    if(!detail)return a.card(id)?.name??'Герой'
    if(id===a.ownHero)return 'свой герой'
    if(id===a.enemyHero)return 'герой врага'
    const side=a.row(0).includes(id)?0:1
    return a.card(id)?.name+' ('+(side?'враг':'свой')+', '+(a.row(side).indexOf(id)+1)+')'
  }
  const target=detail&&'to' in move&&move.to>=0?' → '+name(move.to):''
  if(move.kind==='attack')return name(move.id)+' → '+name(move.to)
  if(move.kind==='power')return (heroPower(g.duel!.active.faction)?.name??'Сила героя')+target
  const card=g.hand.cards.find(i=>i.id===move.id)!.card
  const slot=detail&&move.kind==='summon'?' · место '+(move.slot+1):''
  return (secretStep(card)?'Секрет':card.name)+slot+target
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
export function* game(pair:ReturnType<typeof pairing>,bots:(Model|null)[],budget:number,peeks?:Peeks,compare?:'own'|'both',ownScore?:Evaluation){
  const order=[decks[pair.first],decks[pair.second]]
  const score=order.map((d,i)=>adjustment(bots[i===pair.seat?0:1],d.id))
  if(ownScore)score[pair.seat]=ownScore
  const record=recording(pair.seed,order[0].id,order[1].id)
  const view=peeks?matchView(pair,peeks):observe
  const g=restore(record)
  const a=g.arena,d=g.duel!
  const samples:(Sample&{seat:number})[]=[]
  const frames:Frame[]=[]
  let moves=0,thinking=0,decisions=0
  while(!a.closed){
    const {turn,active:{seat}}=d
    if(turn>maxTurns||++moves>maxCommands)throw Error('Превышен лимит действий · раздача '+pair.seed)
    const b=layout(g),position=view(g)
    const start=performance.now()
    const line=plan(position,budget,g.secrets.count(a.enemyHero)>0,score[seat])
    if(seat===pair.seat){thinking+=performance.now()-start;decisions++}
    const move=line.steps[0],text=describe(g,move)
    if(!peeks){
      const path=order[seat].id
      const sample:Sample&{seat:number}={x:features(position,path),seat,y:.5}
      if(moves===1&&(compare==='both'||compare==='own'&&seat===pair.seat)&&!g.secrets.count(a.enemyHero)){
        const label=decision(position,path,move)
        if(label)sample.pair=label
      }
      samples.push(sample)
    }
    if(!move)moves=0
    if(!(move?execute(g,move,b):g.turn())||!settle(g,move))throw Error('Ошибка действия · '+pair.seed+' · '+turn+' · '+text)
    record.moves.push(move??null)
    const shot=frame(g,turn,seat,text)
    frames.push(shot)
    yield shot
  }
  const winner=a.shown[a.ownHero]?d.active.seat:a.shown[a.enemyHero]?d.rival.seat:-1
  for(const s of samples)s.y=winner===-1?.5:Number(winner===s.seat)
  return {winner,frames,samples,thinking,decisions,record}
}
