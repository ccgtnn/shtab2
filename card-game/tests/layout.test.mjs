import test from 'node:test'
import assert from 'node:assert/strict'
import {positions,heroes,layoutDefaults,badgeOffset} from '../src/scene/layout.ts'
import {rim} from '../src/scene/aim.ts'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'

const small={hero:70,maximum:60,rows:60,spacing:60,stats:70,health:70}
const large={hero:180,maximum:140,rows:140,spacing:140,stats:140,health:150}

test('limits keep rims and stat discs inside the battlefield and apart across formations',()=>{
  for(const [w,h,phone] of [[320,240,true],[360,410,true],[390,580,true],[480,740,true],[1024,370,false],[1440,850,false]]){
    for(const settings of [small,layoutDefaults,large,{...large,spacing:60,rows:60},{...large,hero:70}]){
      const pair=heroes(w,h,settings)
      assert.ok(pair[0].r*6<=w)
      for(let n=0;n<=7;n++)for(const m of [n,7-n]){
        const points=[...positions(w,h,n,0,phone,settings),...positions(w,h,m,1,phone,settings),...pair]
        const discs=[]
        points.forEach((p,i)=>{
          const center=rim(p)
          const hero=i>=n+m
          const factor=(hero?settings.health:settings.stats)/100
          const {x,y}=badgeOffset(factor)
          const marks=(hero?[1]:[-1,1]).map(sign=>({
            x:center.x+sign*x*p.r/160,y:center.y+y*p.r/160,r:53.5*factor*p.r/160
          }))
          if(!hero)assert.ok(marks[0].x+marks[0].r<marks[1].x-marks[1].r)
          for(const a of [center,...marks]){
            assert.ok(Math.min(a.x,w-a.x,a.y,h-a.y)>=a.r)
            for(const b of discs)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=a.r+b.r)
          }
          discs.push(center,...marks)
        })
      }
    }
  }
})

test('creature cap preserves width-limited rows, pitch and row controls move centres',()=>{
  const row=(n,options={})=>positions(360,700,n,0,true,{...layoutDefaults,...options})
  assert.equal(row(6)[0].r,row(6,{maximum:100})[0].r)
  assert.ok(row(2)[0].r<row(2,{maximum:100})[0].r)
  assert.ok(row(2,{spacing:140})[0].x<row(2)[0].x)
  assert.ok(row(2,{rows:60})[0].y<row(2)[0].y)
})

test('layout changes continue from live poses and hit testing follows visible rims',()=>{
  const a=new Arena(6),time=new Timeline(a,deathDefaults)
  time.reset(390,550)
  const start=time.points[a.ownHero]
  time.setLayout(small)
  time.advance(70)
  const mid=time.points[a.ownHero]
  assert.ok(mid.r<start.r&&mid.r>heroes(390,550,small)[1].r)
  time.setLayout(large)
  assert.deepEqual(time.points[a.ownHero],mid)
  time.advance(300)
  assert.deepEqual(time.points[a.ownHero],heroes(390,550,large)[1])
  for(const [id,p] of time.points.entries())assert.equal(time.targetAt(rim(p)),id)
  a.paused=true
  time.setLayout(small)
  assert.deepEqual(time.points[a.ownHero],heroes(390,550,small)[1])
})

test('hero slots persist across compositions and a live resize keeps contact tangent',()=>{
  const a=new Arena(2),time=new Timeline(a,deathDefaults)
  time.resize(360,510,true,small)
  for(const count of [7,6,2]){
    a.reset(count)
    time.reset(360,510)
    assert.deepEqual(time.points.slice(a.enemyHero),heroes(360,510,small))
  }
  assert.ok(a.attack(0,a.enemyHero))
  const hit=a.tracks[0]
  time.advance(hit.times.contact-60)
  time.setLayout(large)
  time.advance(60)
  const {a:source,b:target,m}=time.sample(hit)
  assert.deepEqual(target,rim(time.points[a.enemyHero]))
  const distance=Math.hypot(m.attacker.x-target.x,m.attacker.y-target.y)
  assert.ok(Math.abs(distance-source.r*m.attacker.scale-target.r)<1e-5)
  assert.ok(time.badgeScale(true)>.7&&time.badgeScale(true)<1.5)
  time.advance(100)
  assert.equal(time.badgeScale(false),1.4)
  assert.equal(time.badgeScale(true),1.5)
})

test('spent portrait tint follows release and next round, including pause and idle recovery',()=>{
  const a=new Arena(1),time=new Timeline(a,deathDefaults)
  time.reset(390,600)
  a.attack(0,a.enemyHero)
  time.advance(a.tracks[0].times.release)
  assert.equal(time.tint(0),0xffffff)
  time.advance(75)
  assert.equal(time.tint(0),0xdfdfdf)
  assert.equal(time.tint(a.enemyHero),0xffffff)
  a.paused=true
  time.advance(150)
  assert.equal(time.tint(0),0xdfdfdf)
  a.paused=false
  time.advance(75)
  assert.equal(time.tint(0),0xbfbfbf)
  time.advance(1000)
  assert.equal(time.active,false)
  a.nextRound()
  assert.equal(time.active,true)
  time.advance(75)
  assert.equal(time.tint(0),0xdfdfdf)
  time.advance(75)
  assert.equal(time.tint(0),0xffffff)
  assert.equal(time.active,false)
})
