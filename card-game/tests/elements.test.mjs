import {Sprite,Texture,MeshSimple} from 'pixi.js'
import {DeathLayer} from '../src/scene/death.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {frost,drop,bolt,contour,stripShift,crystal,charge} from '../src/animation/elements.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {presets} from '../src/animation/presets.ts'

test('element geometry is deterministic and finite, masks stay ordered',()=>{
  for(let i=0;i<=100;i++){
    const t=i/100
    for(let n=0;n<36;n++){
      const sample=()=>[...frost(n,t),...bolt(n,t),...Object.values(drop(n,t)),
        ...Object.values(crystal(n,t)),stripShift(n,t)]
      const values=sample()
      assert.ok(values.every(Number.isFinite))
      assert.deepEqual(sample(),values)
    }
    for(const kind of ['blood','shadow']){
      const points=contour(kind,t)
      assert.equal(points.length,96)
      for(let j=0;j<96;j+=2){
        const next=(j+2)%96
        assert.ok(points[j]*points[next+1]-points[j+1]*points[next]>0)
      }
    }
  }
})
test('droplets hang before falling, ice holds and the charge peaks only once',()=>{
  for(let i=0;i<36;i++){
    const held=drop(i,.48)
    assert.deepEqual(drop(i,.55),held)
    assert.ok(drop(i,.95).y>held.y)
    assert.deepEqual(crystal(i,.39),crystal(i,.47))
  }
  let peaks=0
  for(let i=1;i<100;i++){
    const value=charge(i/100)
    if(value>charge((i-1)/100)&&value>charge((i+1)/100))peaks++
  }
  assert.equal(peaks,1)
})
test('four elemental deaths run together, freeze, emit one accent each and reset',()=>{
  const arena=new Arena(7),settings={...deathDefaults}
  const timeline=new Timeline(arena,settings)
  const kinds=['ice','blood','storm','shadow']
  function run(){
    arena.reset(7,[7,8,9,10])
    timeline.reset(320,580)
    const cues=[]
    const advance=dt=>timeline.advance(dt,undefined,(d,accent)=>{if(accent)cues.push(d.kind)})
    for(let i=0;i<4;i++){
      settings.kind=kinds[i]
      arena.attack(i,7+i,presets.light)
      advance(160)
    }
    assert.deepEqual(timeline.deaths.map(d=>d.kind),kinds)
    arena.paused=true
    const before=structuredClone(timeline.deaths)
    advance(3000)
    assert.deepEqual(timeline.deaths,before)
    arena.paused=false
    advance(1500)
    assert.equal(timeline.active,false)
    assert.deepEqual(cues.sort(),[...kinds].sort())
  }
  run()
  run()
})

test('reset during elemental effects releases owned Pixi objects and preserves source art',()=>{
  const layer=new DeathLayer()
  const units=Array.from({length:4},()=>new Sprite(Texture.WHITE))
  for(const age of [90,330,520]){
    const deaths=['ice','blood','storm','shadow'].map((kind,id)=>({
      ...deathDefaults,id,kind,x:60,y:60,angle:0,r:35,age,density:150,
    }))
    layer.sync(deaths,units)
    const children=layer.children.flatMap(v=>v.children)
    const meshes=children.filter(child=>child instanceof MeshSimple)
    assert.equal(meshes.length,2)
    const buffers=meshes.flatMap(mesh=>mesh.geometry.buffers)
    for(const mesh of meshes)assert.ok(mesh.vertices.every(Number.isFinite))
    if(age===520)layer.destroy()
    else layer.sync([],units)
    assert.ok(children.every(child=>child.destroyed))
    assert.ok(buffers.every(buffer=>buffer.destroyed))
    assert.ok(!Texture.WHITE.destroyed)
  }
  units.forEach(unit=>unit.destroy())
})
