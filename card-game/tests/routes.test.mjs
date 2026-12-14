import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {motion} from '../src/animation/motion.ts'
import {routeDefaults,prepare} from '../src/animation/route.ts'
import {Guide} from '../src/scene/guide.ts'
import {approach,defaults,Bend,rim} from '../src/scene/aim.ts'

const a={x:0,y:400,r:27},b={x:245,y:100,r:33}
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
const near=(x,y,tol=.0001)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)
function fixture(){
  const arena=new Arena(7)
  const timeline=new Timeline(arena,deathDefaults)
  timeline.reset(375,620)
  arena.attack(0,11)
  return {arena,timeline,hit:arena.tracks[0]}
}
test('straight mode and classic arrow retain legacy motion',()=>{
  const {hit}=fixture()
  for(const mode of ['straight','guide']){
    const route=prepare(a,b,{...routeDefaults,mode},'straight')
    for(let elapsed=0;elapsed<=505;elapsed+=5){
      hit.elapsed=elapsed
      assert.deepEqual(motion(a,b,hit,route).attacker,motion(a,b,hit).attacker)
    }
  }
})
test('natural arc mirrors windup, turn, contact and return',()=>{
  const {hit}=fixture()
  const left={...b,x:-b.x}
  const options={...routeDefaults,mode:'arc'}
  const r=prepare(a,b,options),l=prepare(a,left,options)
  for(let elapsed=0;elapsed<=505;elapsed+=5){
    hit.elapsed=elapsed
    const p=motion(a,b,hit,r).attacker,q=motion(a,left,hit,l).attacker
    near(p.x,-q.x);near(p.y,q.y);near(p.angle,-q.angle)
  }
})
test('locked guide captures the visible cubic before contact clipping',()=>{
  const {timeline,hit}=fixture()
  const guide=new Guide(),points=timeline.points
  const source=rim(points[0]),target=rim(points[11])
  const normal={x:-1,y:0}
  const aim={id:11,cursor:target,direction:normal}
  guide.draw(points,0,aim,i=>i===11,defaults,375,620)
  const snap=guide.snapshot(0,11)
  assert.ok(snap && snap!=='straight')
  assert.equal(guide.snapshot(1,11),undefined)
  const path=approach(source,target,normal,defaults,375,620,new Bend())
  guide.reset()
  const route=prepare(source,target,routeDefaults,snap)
  const flight=route.path(source,target)
  for(const u of [.25,.5,.75]){
    const p=flight.at(u*flight.total)
    let error=Infinity
    for(let k=0;k<=500;k++)error=Math.min(error,dist(p,path.at(path.total*k/500)))
    assert.ok(error<1)
  }
  hit.elapsed=hit.times.contact
  const touch=motion(source,target,hit,route)
  near(dist(touch.point,touch.attacker),source.r)
  near(dist(touch.point,target),target.r)
  const prev=motion(source,target,{...hit,elapsed:hit.elapsed-.01},route).attacker
  const {dx,dy}=touch
  near(((touch.attacker.x-prev.x)*dx+(touch.attacker.y-prev.y)*dy)/dist(prev,touch.attacker),1,.001)
})

test('short and long approaches stop at both rims and recoil along the incoming tangent',()=>{
  const {hit}=fixture()
  for(const length of [61,76,170,450,1200])for(const angle of [-1.55,-.7,.25,1.55]){
    const source={x:500,y:1400,r:27},target={x:500,y:1400-length,r:33}
    const n={x:Math.sin(angle),y:Math.cos(angle)}
    const path=approach(source,target,n,defaults,1600,1700,new Bend())
    for(const mode of ['guide','arc']){
      const route=prepare(source,target,{...routeDefaults,mode,bend:150},path.cubic)
      const at=elapsed=>motion(source,target,{...hit,elapsed},route)
      const touch=at(hit.times.contact)
      near(dist(touch.attacker,target),60)
      near(dist(touch.point,target),33)
      near(dist(touch.point,touch.attacker),27)
      assert.deepEqual(touch.attacker,at(hit.times.bounce).attacker)
      for(let t=0;t<=hit.times.release;t+=2){
        const m=at(t)
        assert.ok(dist(m.attacker,m.target)>=27*m.attacker.scale+33-1e-5)
      }
      const v=at(hit.times.bounce+30).target
      near((v.x-target.x)*touch.dy-(v.y-target.y)*touch.dx,0)
      assert.ok((v.x-target.x)*touch.dx+(v.y-target.y)*touch.dy>0)
      near(dist(at(hit.times.release).attacker,source),0)
    }
  }
})
test('measured path keeps distance steps even and windup opposes its tangent',()=>{
  const {hit}=fixture()
  const route=prepare(a,b,routeDefaults)
  const path=route.path(a,b)
  const start=path.at(0)
  const wind=motion(a,b,{...hit,elapsed:hit.params.windup},route).attacker
  near((wind.x-a.x)*start.dx+(wind.y-a.y)*start.dy,-a.r*hit.params.pull)
  for(let i=1;i<=40;i++){
    const step=path.total/40
    near(dist(path.at(step*(i-1)),path.at(step*i)),step,.025)
  }
})
test('moving targets, heroes, mixed parallel routes and combat agree across frame sizes',()=>{
  function run(step,mode){
    const {arena,timeline,hit}=fixture()
    const opts={...routeDefaults,mode}
    timeline.launch(hit,opts)
    arena.attack(1,7)
    timeline.launch(arena.tracks[1],{...opts,mode:'straight'})
    timeline.advance(260)
    arena.attack(2,13)
    const moving=arena.tracks.at(-1)
    timeline.launch(moving,opts)
    arena.attack(3,arena.enemyHero)
    const hero=arena.tracks.at(-1)
    timeline.launch(hero,{...opts,mode:'arc'})
    opts.lean=0
    const poses=[]
    for(const dt of [180,50]){
      for(let t=0;t<dt;t+=step)timeline.advance(Math.min(dt-t,step))
      for(const h of [moving,hero]){
        const {m,a,b}=timeline.sample(h)
        poses.push(m.attacker)
        if(m.age===0){
          near(dist(m.attacker,rim(timeline.points[h.to])),a.r+b.r)
          assert.ok(Math.abs(m.attacker.angle)>0)
        }
      }
    }
    timeline.advance(1000)
    assert.equal(timeline.active,false)
    return {poses,hp:arena.shown}
  }
  const baseline=run(180,'straight')
  for(const mode of ['arc','guide']){
    const result=run(180,mode)
    assert.deepEqual(result,run(5,mode))
    assert.deepEqual(result.hp,baseline.hp)
    assert.notDeepEqual(result.poses[0],baseline.poses[0])
  }
})
test('curved return lands at the new allied slot during reflow',()=>{
  const {arena,timeline}=fixture()
  arena.reset(7,[0])
  timeline.reset(375,620)
  arena.attack(2,12)
  const hit=arena.tracks[0]
  timeline.launch(hit,routeDefaults)
  timeline.advance(110)
  arena.attack(0,7)
  timeline.advance(hit.times.release-110)
  const pose=timeline.sample(hit).m.attacker
  near(dist(pose,rim(timeline.points[2])),0)
  near(pose.angle,0)
})

test('moving rim remains tangent throughout the stop and trail controls are captured',()=>{
  const {arena,timeline}=fixture()
  arena.attack(1,7)
  timeline.advance(240)
  arena.attack(2,12)
  const hit=arena.tracks.at(-1)
  const options={...routeDefaults,mode:'arc',lean:0,trail:0}
  timeline.launch(hit,options)
  options.lean=options.trail=150
  timeline.advance(200)
  const {m}=timeline.sample(hit)
  assert.equal(m.trail,0)
  assert.equal(m.attacker.angle,0)
  timeline.advance(30)
  for(let i=0;i<=45;i+=5){
    const {m,a}=timeline.sample(hit)
    const target=rim(timeline.points[hit.to])
    near(dist(m.attacker,target),a.r+target.r)
    timeline.advance(5)
  }
})
