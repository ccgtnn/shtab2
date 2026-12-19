import {Match} from '../src/arena/match.ts'
import {layout} from '../src/ai/simulator.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import {releaseDecks,shuffleSource} from '../src/release/duelDecks.ts'

const pool=discoveryCatalog({}),decks=releaseDecks(pool)
const unit=(attack,health)=>({kind:'creature',cost:1,attack,health,name:'Отряд',art:'06',description:''})
function game(){
  const g=new Match([],100,pool)
  g.startDuel(decks[0].cards,decks[2].cards,shuffleSource('91'),['legions','college'])
  g.hand.setMana(0)
  layout(g)
  return g
}
function position(foes,life,mana=0){
  const g=game(),a=g.arena
  for(const [attack,hp] of foes)a.insert(unit(attack,hp),a.row(0).length,true)
  g.turn()
  while(g.hand.cards.length)g.hand.remove()
  g.hand.setMana(mana)
  a.hurtHero(a.ownHero,30-life)
  return g
}
const recipe=n=>pool.find(c=>c.cardId==='VB-B2000'+String(n).padStart(3,'0'))

export {game,position,recipe,unit}
