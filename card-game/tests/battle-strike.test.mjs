import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/arena/match.ts'
import {read} from '../src/arena/options.ts'
import {combatRim,trajectory} from '../src/arena/strike.ts'
import {AimPath,settings} from '../src/arena/aiming.ts'
import {drawTrail} from '../src/scene/impactPaint.ts'

function setup(options={},phone=false){
  const g=new Match([])
  const o={...read(null,phone?'phone':'desktop'),...options}
  const b=g.layout(phone?320:1280,phone?680:720,o)
  const start=(to=g.arena.row(1)[4],snapshot)=>{
    assert.ok(g.attack(1,to,snapshot))
    return trajectory(g.strike,g.field.points,g.arena,b)
  }
  return {g,b,start}
}

for(const [strikeWeight,contact] of [160,230,300].entries()){
  test('weight '+strikeWeight+' changes cue timing without changing combat stats',()=>{
    const {g,start}=setup({strikeWeight})
    const {hit}=start()
    assert.equal(hit.times.contact,contact)
    const events=[]
    const cue=(h,impact)=>events.push(impact)
    g.advance(contact-1,cue)
    assert.equal(g.arena.shown[hit.to],3)
    assert.equal(g.arena.shown[1],6)
    g.advance(1,cue)
    assert.equal(g.arena.shown[hit.to],0)
    assert.equal(g.arena.shown[1],5)
    g.advance(1000,cue)
    assert.deepEqual(events,[false,true])
    assert.equal(g.log.length,1)
  })
}

test('guide follows the aimed cubic and meets the target rim after resize',()=>{
  const {g,b,start}=setup()
  const id=g.arena.row(1)[5],points=g.field.points
  const a=combatRim(points[1],false),target=combatRim(points[id],false)
  const line=new AimPath().sample(a,{x:target.x-target.r,y:target.y},target,id,settings(b.settings,false,'attack'),b.w,b.h,16)
  const shot=start(id,line.cubic)
  assert.ok(shot.sample().flight)
  g.advance(190)
  const next=g.layout(390,844,read(null,'phone'))
  const after=trajectory(g.strike,g.field.points,g.arena,next)
  g.advance(40)
  for(const f of [shot,after]){
    const {attacker:u,target:v,point}=f.sample()
    assert.ok(Math.abs(Math.hypot(u.x-v.x,u.y-v.y)-f.a.r-f.b.r)<.01)
    assert.ok(Math.abs(Math.hypot(point.x-v.x,point.y-v.y)-f.b.r)<.01)
  }
})

test('straight, arc and classic guide respect the selected route and muted effects',()=>{
  for(const strikeMode of [0,1,2]){
    const {g,start}=setup({strikeMode,strikeShake:0,strikeSparks:0,strikeTrail:0})
    const f=start(undefined,'straight')
    g.advance(200)
    assert.equal(!!f.sample().flight,strikeMode===1)
    assert.equal(f.sample().trail,0)
    assert.equal(f.hit.params.sparks,0)
    g.advance(45)
    assert.equal(f.sample().shake,0)
  }
})

test('short curves leave a visible trail and the shield stays inside the phone edge',()=>{
  const {g,start}=setup({strikeMode:1,strikeWeight:2},true)
  const f=start(g.arena.row(1)[0])
  assert.equal(f.hit.material,'shield')
  g.advance(255)
  const pen={n:0,moveTo(){return this},lineTo(){return this},stroke(){this.n++}}
  drawTrail(pen,f.sample(),f.a,f.hit,f.a.r)
  assert.ok(pen.n>0)
  for(let i=0;i<40;i++){
    g.advance(10)
    const m=f.sample()
    assert.ok(m.target.x+Math.min(0,m.dx*m.shake)>=f.b.r-.001)
  }
})

function weighted(power,options={}){
  const {g,start}=setup(options)
  g.states.grant(1,{attackBonus:power-g.arena.power(1)})
  const f=start(g.arena.enemyHero)
  const at=ms=>{f.hit.elapsed=ms;return f.sample()}
  return {f,at}
}

test('current attack changes anticipation, acceleration and recoil on the same clock',()=>{
  for(const strikeMode of [0,1,2]){
    const light=weighted(1,{strikeMode}),heavy=weighted(7,{strikeMode})
    assert.deepEqual(light.f.hit.times,heavy.f.hit.times)
    assert(heavy.at(100).offset<light.at(100).offset)
    assert(heavy.at(165).offset<light.at(165).offset)
    assert(heavy.f.hit.params.pitch<light.f.hit.params.pitch)
    assert(heavy.f.hit.params.recoil>light.f.hit.params.recoil)
    for(const {f,at} of [light,heavy]){
      const {attacker:a,target:b}=at(230)
      assert(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-f.a.r-f.b.r)<.01)
      assert.deepEqual(at(230).attacker,at(275).attacker)
      assert.deepEqual(at(310),at(310))
      assert(Math.abs(at(505).offset)<1e-6)
      assert.equal(at(505).attacker.scale,1)
    }
  }
})

test('very large buffs cap visual force and muted settings stay silent visually',()=>{
  const options={strikeShake:0,strikeTrail:0,strikeSparks:0}
  const {f,at}=weighted(100,options)
  assert.deepEqual(f.hit.params,weighted(7,options).f.hit.params)
  assert.equal(at(180).trail,0)
  assert.equal(at(240).shake,0)
  assert.equal(f.hit.params.sparks,0)
})
