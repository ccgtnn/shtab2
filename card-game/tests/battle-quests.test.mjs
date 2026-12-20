import test from 'node:test'
import assert from 'node:assert/strict'
import {Quests,visibleQuests} from '../src/domain/quests.ts'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/layout.ts'
import {heroLayers} from '../src/arena/heroLayers.ts'
import {defaults} from '../src/heroes/settings.ts'
import {markers} from '../src/heroes/markers.ts'
const main={kind:'quest',event:'summon',required:2,oneTurn:false}
const mini={kind:'mini',event:'cardPlayed',required:2,oneTurn:true}
test('one main quest and three mini quests per owner, with validated limits',()=>{
 const q=new Quests()
 for(const patch of [{required:0},{required:31},{required:1.2},{kind:'other'},{event:'constructor'},{oneTurn:1}])
  assert.equal(q.add(4,{...main,...patch}),false)
 assert.ok(q.add(4,main))
 assert.equal(q.add(4,main),false)
 for(const event of ['cardPlayed','spellCast','power'])assert.ok(q.add(4,{...mini,event}))
 assert.equal(q.add(4,{...mini,event:'summon'}),false)
 assert.ok(q.add(5,main))
 assert.equal(q.list(4).length,4)
 assert.equal(q.list(5).length,1)
})
test('secrets keep their slots and hidden objectives retain progress',()=>{
 const q=new Quests()
 for(const event of ['power','summon','cardPlayed'])q.add(0,{...mini,event})
 q.add(0,main)
 q.emit(0,'summon')
 const list=q.list(0)
 for(let secrets=0;secrets<=5;secrets++){
  const shown=visibleQuests(list,secrets)
  const slots=markers({...defaults,secrets,...shown})
  assert.equal(slots.filter(x=>x.kind==='secret').length,secrets)
  assert.equal(slots.length,Math.min(5,secrets+4))
  assert.equal(shown.quest,secrets<5)
 }
 assert.equal(visibleQuests(list,0).progress,1)
 assert.equal(visibleQuests(list,0).miniProgress[1].progress,1)
})
test('turn boundaries reset only unfinished short goals, completion fires once',()=>{
 const done=[]
 const q=new Quests((owner,item)=>done.push([owner,item.event]))
 q.add(7,main);q.add(7,mini)
 q.emit(7,'cardPlayed');q.emit(7,'summon')
 q.nextTurn()
 assert.deepEqual(q.list(7).map(x=>x.progress),[1,0])
 for(let i=0;i<4;i++)q.emit(7,'cardPlayed')
 q.nextTurn()
 assert.deepEqual(done,[[7,'cardPlayed']])
 assert.equal(q.list(7)[1].progress,2)
 q.remove(7,1)
 assert.equal(q.list(7).length,1)
})
test('actual summons, attacks, plays and hero powers count once and never leak across resets',()=>{
 const g=new Match([])
 g.layout(1366,768,read(null))
 const q=g.reactions.quests=new Quests(),a=g.arena,owner=a.ownHero
 q.add(owner,main)
 for(const event of ['power','attack','cardPlayed'])q.add(owner,{...mini,event})
 g.practiceHome='legions'
 assert.ok(g.usePower());assert.ok(!g.usePower())
 assert.ok(g.attack(1,a.row(1)[4]));assert.ok(!g.attack(1,a.row(1)[4]))
 g.advance(1600)
 const card={kind:'creature',art:'06',name:'Test',cost:1,health:1,attack:1}
 a.insert(card,0)
 g.plays.record(g,card)
 assert.deepEqual(q.list(owner).map(x=>x.progress),[1,1,1,1])
 assert.equal(q.list(a.enemyHero).length,0)
 g.reset()
 assert.equal(q.list(owner).length,0)
})
test('only a changed objective repaints the cached hero',()=>{
 const q=new Quests(),player={}
 let builds=0
 const get=heroLayers(()=>++builds)
 q.add(0,main)
 const draw=()=>get(player,0,{quests:q.list(0)})
 assert.equal(draw(),1)
 q.emit(1,'summon');q.emit(0,'power')
 assert.equal(draw(),1)
 q.emit(0,'summon')
 assert.equal(draw(),2)
 assert.equal(draw(),2)
})
test('duel turn events stay with the original hero when sides swap',()=>{
 const g=new Match([])
 const deck=Array(30).fill({kind:'creature',name:'Отряд',health:4,attack:1,art:'06',cost:9,description:''})
 g.startDuel(deck,deck,()=>0,['legions','legions'])
 g.layout(1366,768,read(null))
 const q=g.reactions.quests=new Quests(),a=g.arena.ownHero,b=g.arena.enemyHero
 for(const id of [a,b])q.add(id,{...main,event:'turnStart'})
 q.add(a,mini)
 q.emit(a,'cardPlayed')
 assert.ok(g.turn())
 assert.equal(g.arena.ownHero,b)
 assert.deepEqual(q.list(a).map(x=>x.progress),[0,0])
 assert.equal(q.list(b)[0].progress,1)
 g.advance(2000)
 assert.ok(g.turn())
 assert.equal(q.list(a)[0].progress,1)
 assert.equal(q.list(b)[0].progress,1)
})
