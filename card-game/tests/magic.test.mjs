import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Sprite,Texture} from 'pixi.js'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {presets} from '../src/animation/presets.ts'
import {ThunderLayer} from '../src/scene/thunder.ts'
import {wounded} from '../src/animation/chains.ts'
import {spells} from '../src/animation/magic.ts'

const kinds=['bolt','chain','tempest','judgment','spark']
function setup(n=7){
  const a=new Arena(n),t=new Timeline(a,deathDefaults)
  function reset(){
    a.reset(n,n===7?wounded('wave'):[])
    t.reset(320,570)
  }
  reset()
  function cast(kind,to=n+1,power=1){
    if(kind==='chain')t.chains.start('lightning',120,presets.medium,undefined,power,to)
    else assert.ok(t.magic.start(a,t.points,kind,to,power,presets.medium))
  }
  return {a,t,reset,cast}
}

test('directed strikes hit once, cannot select allies and spend no attacker',()=>{
  for(const [kind,ms,damage] of [['bolt',355,3],['judgment',505,5],['spark',34,1]]){
    const {a,t,cast}=setup()
    assert.ok(!t.magic.start(a,t.points,kind,1,1,presets.medium))
    cast(kind,a.enemyHero)
    t.advance(ms-1)
    assert.equal(a.shown[a.enemyHero],30)
    assert.equal(t.advance(1).length,1)
    assert.equal(a.shown[a.enemyHero],30-damage)
    assert.equal(a.shown[a.ownHero],30)
    for(const dt of [75,75,50,1000])assert.equal(t.advance(dt).length,0)
    assert.equal(a.spent.size,0)
    assert.ok(!t.active)
  }
  assert.ok(spells.spark.dash+spells.spark.tail<=200)
})

test('tempest changes the entire live row atomically, excludes heroes and shares the budget',()=>{
  const {a,t,cast}=setup()
  const hp=a.shown.slice()
  cast('tempest')
  t.advance(749)
  assert.deepEqual(a.shown,hp)
  const ids=a.row(1),snapshots=[]
  const hits=t.advance(1,undefined,undefined,()=>snapshots.push(a.shown.slice()))
  assert.deepEqual(hits.map(h=>h.to),ids)
  for(const snapshot of snapshots)assert.deepEqual(snapshot,hp.map((v,i)=>ids.includes(i)?v-2:v))
  assert.equal(t.deaths.length,3)
  assert.ok(t.echoes.length===7&&t.echoes.every(e=>e.age===0&&e.fresh))
  assert.equal(hits.filter(h=>h.pulse.index===0).length,1)
  assert.ok(hits.reduce((sum,h)=>sum+h.params.shake,0)<presets.medium.shake)
  assert.ok(a.attack(0,a.enemyHero))
  t.advance(1300)
  cast('tempest')
  assert.deepEqual(t.advance(750).map(h=>h.to),[8,9,11,12])
})

test('tempest waits for a competing attack and omits its victim, keeping one contact time',()=>{
  const {a,t,cast}=setup()
  cast('tempest')
  t.advance(600)
  assert.ok(a.attack(1,7))
  t.advance(200)
  assert.equal(a.shown[8],5)
  const hits=t.advance(400).filter(h=>h.pulse)
  assert.deepEqual(hits.map(h=>h.to),[8,9,10,11,12,13])
  assert.equal(new Set(t.echoes.map(e=>e.age)).size,1)
})

test('a lethal attack during charge cancels the selected target without redirecting',()=>{
  for(const kind of ['bolt','chain','judgment']){
    const {a,t,cast}=setup()
    cast(kind,7)
    assert.ok(a.attack(1,7))
    assert.ok(a.attack(2,12))
    assert.deepEqual(t.advance(5000).map(h=>h.to),[7,12])
    assert.ok(!t.active)
    assert.equal(a.shown[8],5)
    assert.equal(a.shown[12],3)
  }
})

test('seeded chain starts at the allied hero and crosses creature → hero → creature',()=>{
  for(const [first,path] of [[12,[12,8,13,14,10]],[14,[14,8,12,13,10]]]){
    const {a,t}=setup()
    t.chains.start('lightning',120,presets.medium,undefined,1,first,1)
    assert.equal(t.chains.charge.source,a.ownHero)
    for(let i=0;i<5;i++){
      const [h]=t.advance(i?250:400)
      assert.equal(h.to,path[i])
      assert.equal(h.pulse.damage,2)
      assert.equal(h.pulse.storm.source,path[i-1]??a.ownHero)
    }
    assert.ok(!t.chains.active)
  }
})

test('all spells agree across time steps, speed and intensity, and reset while paused',()=>{
  for(const kind of kinds){
    function run(dt,power){
      const {a,t,cast,reset}=setup()
      cast(kind,8,power)
      t.advance(20)
      a.paused=true
      const before=JSON.stringify([t.magic.pending,t.chains.charge,a.tracks])
      t.advance(5000)
      assert.equal(JSON.stringify([t.magic.pending,t.chains.charge,a.tracks]),before)
      reset()
      assert.ok(!t.active)
      cast(kind,8,power)
      const hits=[]
      for(let n=0;t.active&&n<3000;n++)hits.push(...t.advance(dt).map(h=>h.to))
      assert.ok(!t.active)
      assert.equal(t.echoes.length,0)
      assert.ok(a.shown.every((_,id)=>!a.busy(id)))
      return [hits,a.shown]
    }
    const expected=run(10000,1)
    assert.deepEqual(run(16.67*.25,0),expected)
    assert.deepEqual(run(16.67*2,1.5),expected)
  }
})

test('shared electricity layer reuses a bounded pool across all spells and releases it',()=>{
  const {a,t,cast,reset}=setup()
  const layer=new ThunderLayer(Object.fromEntries(['orb','flash','streak','ring'].map(k=>[k,Texture.WHITE])))
  const units=a.shown.map(()=>new Sprite())
  const draw=()=>layer.draw(t,a,units,320,570)
  let capacity
  for(let n=0;n<2;n++){
    for(const kind of kinds){
      reset()
      cast(kind)
      while(t.active){
        t.advance(25)
        draw()
      }
      assert.ok(!layer.visible)
      assert.ok(layer.children.filter(c=>c instanceof Sprite).every(s=>!s.visible))
    }
    capacity??=layer.children.length
    assert.equal(layer.children.length,capacity)
    assert.ok(capacity<=22)
  }
  const children=layer.children.slice()
  layer.destroy()
  assert.ok(children.every(c=>c.destroyed))
  assert.ok(layer.shade.destroyed)
  for(const s of units)s.destroy()
})

test('repeat keeps spell and target, aiming overrides only the temporary arrow',async ctx=>{
  const {magicPanel}=await import('../src/magicPanel.ts')
  const {defaults}=await import('../src/scene/aim.ts')
  const {a,t,reset}=setup()
  const controls={}
  const element=key=>controls[key]??={querySelectorAll:()=>[]}
  globalThis.document={querySelector:element,getElementById:id=>element('#'+id)}
  ctx.after(()=>{delete globalThis.document})
  let aiming=false
  const panel=magicPanel(a,t,true,demo=>{if(demo)reset()},()=>{aiming=true},ok=>{
    assert.ok(ok)
    aiming=false
  },()=>({params:presets.medium,interval:120}))
  controls['#spell'].value='bolt'
  controls['#fresh-magic'].checked=true
  controls['#magic-power'].valueAsNumber=100
  controls['#cast'].onclick()
  assert.ok(aiming)
  const original={...defaults}
  const arrow=panel.arrow(original)
  assert.equal(arrow.style,'energy')
  assert.equal(arrow.palette,'ice')
  assert.deepEqual(original,defaults)
  panel.cast(11)
  t.advance(135)
  controls['#spell'].value='tempest'
  controls['#magic-power'].valueAsNumber=150
  controls['#recast'].onclick()
  assert.equal(t.magic.pending.length,1)
  assert.equal(t.magic.pending[0].power,1.5)
  assert.equal(t.magic.pending[0].wait,270)
  assert.deepEqual(t.advance(5000).map(h=>[h.to,h.pulse.damage]),[[11,3]])
  controls['#spell'].value='stream'
  controls['#ice-time'].valueAsNumber=400
  controls['#cast'].onclick()
  panel.cast(a.enemyHero)
  assert.equal(t.ice.shot.to,a.enemyHero)
  assert.equal(t.ice.shot.variant,'stream')
  t.advance(300)
  controls['#ice-time'].valueAsNumber=650
  controls['#recast'].onclick()
  assert.equal(t.ice.shot.flight,650)
  assert.equal(t.ice.shot.elapsed,0)
  reset()
  assert.equal(t.ice.shot,undefined)
})

test('reset clears a live cloud and suspended afterglow without delayed callbacks',()=>{
  for(const kind of ['tempest','judgment']){
    const {a,t,reset,cast}=setup()
    for(const ms of [170,830]){
      cast(kind)
      t.advance(ms)
      a.paused=true
      const before=JSON.stringify([t.magic.pending,t.echoes])
      t.advance(1200)
      assert.equal(JSON.stringify([t.magic.pending,t.echoes]),before)
      reset()
      assert.ok(!t.active)
      assert.deepEqual(t.advance(10000),[])
      assert.ok(!t.echoes.length&&!t.deaths.length)
    }
  }
})

test('automatic seeds survive reset and explicit replay ignores the visual seed and frame rate',()=>{
  const {a,t,reset}=setup()
  let previous
  for(let i=0;i<36;i++){
    reset()
    const seed=t.chains.start('lightning',0,presets.light,undefined,1,11)
    const path=t.advance(5000).map(h=>h.to)
    assert.equal(path[0],11)
    assert.equal(new Set(path).size,5)
    assert.ok(path.every(id=>id>=7&&id<=a.enemyHero))
    assert.notDeepEqual(path,previous)
    previous=path
    reset()
    t.reset(820,400,102+i)
    t.chains.start('lightning',0,presets.light,undefined,.5,11,seed)
    const replay=[]
    while(t.active)replay.push(...t.advance(16.67).map(h=>h.to))
    assert.deepEqual(replay,path)
  }
})

test('dead candidates are skipped before launch and after selection, a busy survivor waits',()=>{
  for(const id of [8,13]){
    const {a,t}=setup()
    // Seed 1 normally visits 12,8,13,hero,10. Intervene just before the next launch.
    t.chains.start('lightning',120,presets.medium,undefined,1,12,1)
    const before=t.advance(id===8?500:750)
    assert.ok(a.attack(0,id))
    const waiting=t.advance(100)
    assert.equal(waiting.length,0)
    const hits=[...before,...t.advance(5000)].filter(h=>h.pulse)
    assert.deepEqual(hits.map(h=>h.to),id===8?[12,8,13,14,10]:[12,8,14,10,9])
    assert.deepEqual(hits.map(h=>h.pulse.storm.source),[a.ownHero,...hits.slice(0,-1).map(h=>h.to)])
    assert.ok(!t.active)
  }
  const {a,t}=setup(2)
  assert.ok(a.attack(0,2))
  t.advance(1000)
  t.chains.start('lightning',0,presets.medium,undefined,1,3,42)
  assert.deepEqual(t.advance(5000).map(h=>h.to),[3,a.enemyHero])
})
