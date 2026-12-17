import test from 'node:test'
import assert from 'node:assert/strict'
import {accepts} from '../src/arena/targets.ts'
import {AimPath,marker,settings,styles} from '../src/arena/aiming.ts'
import {board,device,read} from '../src/arena/layout.ts'
import {Match} from '../src/arena/match.ts'

test('attack, harm and support use distinct markers and legal sides',()=>{
  const g=new Match([]),a=g.arena
  const ally=a.row(0)[0],foe=a.row(1)[0]
  a.spent.add(ally)
  assert.deepEqual(['attack','harmful','beneficial'].map(marker),['target','harmful','beneficial'])
  for(const intent of ['attack','harmful','beneficial']){
    for(const id of [ally,a.ownHero])assert.equal(accepts(g,intent,id),intent==='beneficial')
    for(const id of [foe,a.enemyHero])assert.equal(accepts(g,intent,id),intent!=='beneficial')
    assert.ok(!accepts(g,intent,100))
  }
  a.shown[ally]=0
  assert.ok(!accepts(g,'beneficial',ally))
  a.paused=true
  assert.ok(!accepts(g,'harmful',foe)&&!accepts(g,'beneficial',a.ownHero))
})

test('profiles retain old layout fields and choose independent arrows without changing spell polarity',()=>{
  const o=read('{"unit":111,"spellStyle":8,"aimScale":-1,"attackStyle":2}')
  assert.equal(o.unit,111)
  assert.equal(o.aimScale,60)
  assert.equal(settings(o,false,'attack').style,'segments')
  assert.equal(settings(o,false,'harmful').style,'energy')
  for(const i of styles.keys()){
    const s={...o,spellStyle:i}
    assert.equal(settings(s,true,'harmful').palette,'scarlet')
    assert.equal(settings(s,true,'beneficial').palette,'emerald')
  }
})

test('all four guides touch the facing rim on desktop, phone rows and staggered corners',()=>{
  for(const [w,h] of [[320,568],[390,844],[1280,720]]){
    for(let n=1;n<=7;n++){
      const o={...read(null,device(w,h)),ally:n,foe:n}
      const b=board(w,h,o)
      for(const i of styles.keys()){
        const s=settings({...o,attackStyle:i},b.phone,'attack')
        const path=new AimPath()
        for(const start of b.sides[1].row){
          const from={...start,r:start.r*.83}
          for(const [id,p] of b.sides[0].row.entries()){
            const to={...p,r:p.r*.83}
            for(const dx of [-1,0,1]){
              const cursor={x:p.x+dx*p.r*.8,y:p.y}
              const line=path.sample(from,cursor,to,id,s,w,h,16)
              assert.ok(line)
              assert.ok(Math.abs(Math.hypot(line.tip.x-p.x,line.tip.y-p.y)-to.r)<.001)
              for(const pt of [line.left,line.right,line.tip,line.at(line.shaft/2)]){
                assert.ok(pt.x>=0&&pt.x<=w&&pt.y>=0&&pt.y<=h)
              }
            }
          }
          path.reset()
        }
      }
    }
  }
})

test('summon fatigue clears on the next allied turn and cannot be confused with attacking',()=>{
  const card={kind:'creature',name:'Страж',cost:1,art:'06',health:5,attack:3,description:''}
  const g=new Match([card])
  const b=g.layout(1280,720,read(null))
  g.motion.place(g.hand.cards,b.hand,b.cards)
  const p=g.field.expanded()[0]
  assert.ok(g.aim(1,p,false,b)&&g.drop(p,b))
  const id=g.play.arriving
  assert.ok(g.justSummoned.has(id))
  g.layout(1280,720,read(null))
  g.field.advance(900)
  g.play.advance(900)
  assert.ok(g.turn()&&g.turn())
  assert.ok(!g.justSummoned.has(id)&&g.canAttack(id))
})
