import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Sprite,Texture,MeshSimple} from 'pixi.js'
import {DeathLayer} from '../src/scene/death.ts'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {presets} from '../src/animation/presets.ts'
import {kinds,resolveKind,deathDefaults} from '../src/animation/death.ts'
import {vortex,vortexIndices,vortexSize,ghost,split,dust} from '../src/animation/afterlife.ts'

test('vortex twists the inner rings faster without folding or collapsing triangles',()=>{
  const out=new Float32Array(vortexSize)
  for(let i=0;i<=100;i++){
    vortex(out,i/100)
    for(let j=0;j<vortexIndices.length;j+=3){
      const a=2*vortexIndices[j],b=2*vortexIndices[j+1],c=2*vortexIndices[j+2]
      const area=(out[b]-out[a])*(out[c+1]-out[a+1])-(out[c]-out[a])*(out[b+1]-out[a+1])
      assert.ok(Number.isFinite(area)&&area>0)
    }
  }
  vortex(out,.5)
  const outer=vortexIndices.at(-2)*2
  assert.ok(Math.abs(out[2]*out[outer+1]-out[3]*out[outer])>.01)
})
test('ghost rises, halves wait then separate, all trajectories remain finite',()=>{
  let previous=0
  for(let i=0;i<=100;i++){
    const t=i/100,g=ghost(t),l=split(t,-1),r=split(t,1)
    assert.ok(g.y<=previous && g.scale>=1 && g.alpha>=0 && g.alpha<=1)
    previous=g.y
    assert.equal(l.x,-r.x)
    assert.equal(l.angle,-r.angle)
    if(t<.32)assert.equal(Math.abs(l.x),0)
    if(t>.32)assert.ok(l.x<0 && r.x>0)
    for(const kind of ['void','rise','rift'])for(let n=0;n<36;n++){
      const p=dust(kind,n,t)
      assert.ok(Object.values(p).every(Number.isFinite))
      assert.ok(p.alpha>=0 && p.alpha<=1)
    }
  }
  assert.ok(ghost(1).alpha<1e-8)
  assert.equal(split(1,1).alpha,0)
})
test('seeded selection covers ten kinds and is fixed per dead ID across pause and replay',()=>{
  assert.equal(kinds.length,10)
  const kindsSeen=new Set(Array.from({length:150},(_,i)=>resolveKind('random',i,8)))
  assert.deepEqual(kindsSeen,new Set(kinds))
  const arena=new Arena(7),settings={...deathDefaults,kind:'random'}
  const timeline=new Timeline(arena,settings)
  for(const dt of [300,5]){
    settings.kind='random'
    arena.demo('triple',presets.medium)
    timeline.reset(320,580,53)
    const sounds=[]
    const step=ms=>timeline.advance(ms,undefined,(d,accent)=>sounds.push([d.kind,accent]))
    for(let i=0;i<300;i+=dt)step(dt)
    const selected=timeline.deaths.map(d=>d.kind)
    assert.deepEqual(selected,['storm','shadow','blood'])
    assert.deepEqual(sounds,selected.map(kind=>[kind,false]))
    settings.kind='rift'
    arena.paused=true
    step(5000)
    assert.equal(sounds.length,3)
    arena.paused=false
    step(500)
    assert.deepEqual(timeline.deaths.map(d=>d.kind),selected)
    assert.deepEqual(sounds.slice(3),selected.map(kind=>[kind,true]))
    step(500)
    assert.equal(timeline.active,false)
  }
})
test('all choices preserve combat and scenarios regardless of duration',()=>{
  for(const mode of ['single','seven','triple','sequence']){
    let expected
    for(const kind of [...kinds,'random'])for(const duration of [200,1000]){
      const arena=new Arena(2)
      const timeline=new Timeline(arena,{...deathDefaults,kind,duration})
      arena.demo(mode,presets.heavy)
      timeline.reset(320,580)
      const sounds=[]
      timeline.advance(2000,undefined,(d,accent)=>{if(!accent)sounds.push(d.kind)})
      assert.equal(sounds.length,['triple','sequence'].includes(mode)?3:1)
      if(kind!=='random')assert.ok(sounds.every(k=>k===kind))
      expected??=arena.shown
      assert.deepEqual(arena.shown,expected)
      assert.equal(timeline.active,false)
    }
  }
})
test('Pixi views reuse meshes, masks and texture and release buffers on reset and completion',()=>{
  const layer=new DeathLayer()
  const units=kinds.map(()=>new Sprite(Texture.WHITE))
  for(const density of [0,150]){
    const deaths=kinds.map((kind,id)=>({...deathDefaults,kind,density,id,x:50,y:50,r:25,angle:0,age:0}))
    layer.sync(deaths,units)
    const views=[...layer.children]
    const objects=views.flatMap(v=>v.children)
    const meshes=objects.filter(o=>o instanceof MeshSimple)
    const buffers=meshes.flatMap(m=>m.geometry.buffers)
    assert.ok(buffers.length>0)
    for(const age of [100,260,500]){
      deaths.forEach(d=>d.age=age)
      layer.sync(deaths,units)
      assert.ok(layer.children.flatMap(v=>v.children).every((obj,i)=>obj===objects[i]))
    }
    layer.sync(deaths.slice(2),units)
    assert.ok(views[0].destroyed && views[1].destroyed && !views[2].destroyed)
    layer.sync([],units)
    assert.equal(layer.children.length,0)
    assert.ok(objects.every(o=>o.destroyed))
    assert.ok(buffers.every(b=>b.destroyed))
    assert.ok(!Texture.WHITE.destroyed)
  }
  units.forEach(u=>u.destroy())
  layer.destroy()
})
