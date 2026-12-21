import test from 'node:test'
import assert from 'node:assert/strict'
import {Aftermath,impactAt,pulseDuration} from '../src/arena/aftermath.ts'
import {Match} from '../src/arena/match.ts'
import {rattleFlight,trailPoint} from '../src/animation/rattleFlight.ts'

const p={x:170,y:350,r:30},q={x:196,y:100,r:42}
const sample=(age,late=false,to=q)=>rattleFlight(p,to,age,impactAt,pulseDuration,late)
test('flight hits the near rim exactly at contact, independent of frame order',()=>{
  assert.equal(sample(-1),undefined)
  assert.equal(sample(pulseDuration),undefined)
  const mid=sample(245),hit=sample(impactAt)
  assert.ok(mid.head>0&&mid.head<1)
  assert.equal(hit.head,1)
  assert.deepEqual(trailPoint(hit,0),{x:p.x,y:p.y})
  const end=trailPoint(hit,1)
  assert.ok(Math.abs(Math.hypot(q.x-end.x,q.y-end.y)-q.r*.82)<.001)
  assert.deepEqual(mid,sample(245))
  assert.ok(Number.isFinite(trailPoint(sample(300,false,p),.5).x))
})
test('late selection never draws a speculative path',()=>{
  assert.equal(sample(impactAt-1,true).beam,0)
  assert.equal(sample(impactAt,true).head,1)
  assert.equal(sample(impactAt,true).beam,1)
  assert.equal(sample(pulseDuration-1,true).beam,0)
})
test('shield and control expose only the actual selected recipient at contact',()=>{
  for(const rattle of [{kind:'grantShield'},{kind:'control',step:{target:'randomEnemyUnit'}}]){
    const g=new Match([])
    g.reset(3,0,3)
    const a=g.arena,rows=[a.row(0),a.row(1)],id=rows[0][0]
    let rolls=0
    g.random=()=>{rolls++;return 0}
    g.states.grant(id,{rattle})
    a.hurt(id,99)
    const seq=new Aftermath(g,rows),tr=seq.triggers[0]
    seq.advance(g,impactAt-1)
    assert.equal(rolls,0)
    assert.equal(tr.recipient,undefined)
    seq.advance(g,1)
    assert.equal(rolls,1)
    assert.equal(tr.recipient,rattle.kind==='control'?rows[1][0]:rows[0][1])
    assert.equal(tr.to,undefined)
    if(rattle.kind==='grantShield')assert.match(g.log[0],/Божественный щит · существо №1/)
    seq.advance(g,25)
    assert.equal(rolls,1)
  }
})
