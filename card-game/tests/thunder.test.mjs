import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Sprite,Texture} from 'pixi.js'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {presets} from '../src/animation/presets.ts'
import {filament,peak,reveal} from '../src/animation/thunder.ts'
import {ThunderLayer} from '../src/scene/thunder.ts'
import {rim} from '../src/scene/aim.ts'

function setup(delay=0,mode='lightning',power=1,dash=130){
  const a=new Arena(7),t=new Timeline(a,deathDefaults)
  const repeat=()=>{
    a.reset()
    t.reset(320,570)
    t.chains.start(mode,delay,{...presets.medium,dash},undefined,power??undefined)
  }
  repeat()
  return {a,t,repeat}
}

test('one intro, five unmodified dashes, no advance damage, independent finale',()=>{
  for(const delay of [0,500])for(const power of [0,1,1.5]){
    const {a,t}=setup(delay,'lightning',power)
    t.advance(269)
    assert.equal(a.tracks.length,0)
    assert.equal(t.chains.charge.elapsed,269)
    for(let i=0;i<5;i++){
      t.advance(i?delay+130:131) // elapsed at contact
      assert.equal(a.shown[7+i],i?3:0)
      assert.equal(a.shown[8+i],5)
      const echo=t.echoes.at(-1)
      assert.equal(echo.age,0)
      assert.equal(echo.index,i)
      assert.equal(echo.power,power)
    }
    t.advance(449)
    assert.ok(!a.busy(11)&&!t.chains.active)
    assert.equal(t.echoes.length,1)
    t.advance(1)
    assert.equal(t.echoes.length,0)
    assert.ok(!t.active)
  }
})

test('coalesced contact has one visible peak and a true game-time expiry',()=>{
  const {t}=setup()
  const cues=[]
  const hits=t.advance(270+130*3+110,undefined,undefined,h=>cues.push(h.to))
  assert.deepEqual(cues,[7,8,9])
  assert.deepEqual(hits.map(h=>h.to),cues)
  const echo=t.echoes.at(-1)
  assert.equal(echo.age,110)
  assert.equal(peak(echo),1)
  assert.equal(t.echoes.filter(e=>e.fresh).length,1)
  t.advance(1)
  assert.ok(peak(echo)<.01)
  assert.deepEqual(t.advance(5000).map(h=>h.to),[10,11])
  assert.ok(!t.active)
})

test('pause, reset and repeat discard stale charge and tails',()=>{
  const {a,t,repeat}=setup()
  for(const dt of [135,270+130*5+370]){
    repeat()
    t.advance(dt)
    const state=JSON.stringify([t.chains.charge,t.echoes])
    a.paused=true
    t.advance(10000)
    assert.equal(JSON.stringify([t.chains.charge,t.echoes]),state)
    t.reset(320,570)
    assert.ok(!t.active)
    repeat()
    assert.equal(t.chains.charge.elapsed,0)
    assert.equal(t.echoes.length,0)
    assert.equal(t.advance(6000).length,5)
  }
})

test('manual attacks remain available and a missing fifth target cancels the finale',()=>{
  const {a,t}=setup(500)
  for(let i=0;i<3;i++){
    assert.ok(a.attack(i,11))
    t.advance(550)
  }
  assert.equal(a.shown[11],0)
  const later=t.advance(1300)
  assert.ok(later.every(h=>h.to!==11))
  assert.ok(!t.echoes.some(e=>e.index===4))
  assert.ok(!t.active)
})

test('classic B and both E bolts skip the intro and all storm overlays',()=>{
  for(const [mode,ids] of [['parallel',[7,13,8,12,9,11]],['lightning',[7,8,9,10,11]]]){
    const {a,t}=setup(0,mode,mode==='parallel'?1.5:null)
    assert.ok(!t.chains.charge)
    assert.ok(a.busy(7))
    const hits=t.advance(130*ids.length)
    assert.deepEqual(hits.map(h=>h.to),ids)
    assert.ok(hits.every(h=>!h.pulse.storm))
    assert.equal(t.echoes.length,0)
  }
})

test('live endpoints survive 7→6 and resize, then freeze at the rim',()=>{
  const {t,a}=setup()
  t.advance(590)
  const h=a.tracks.at(-1)
  assert.equal(h.to,9)
  t.resize(800,390)
  const {a:source,b}=t.sample(h)
  assert.deepEqual(source,t.source(8))
  assert.deepEqual(b,rim(t.points[9]))
  t.advance(70)
  const e=t.echoes.at(-1)
  assert.ok(Math.abs(Math.hypot(e.end.x-e.b.x,e.end.y-e.b.y)-e.b.r)<1e-8)
  const frozen={...e.end}
  t.advance(100)
  assert.deepEqual(e.end,frozen)
  assert.equal(reveal(0,30),0)
  assert.equal(reveal(15,30),.5)
  assert.equal(reveal(70,130),0)
  assert.equal(reveal(130,130),1)
  for(const i of [0,12])assert.equal(filament(17,4,72,i),0)
  assert.notEqual(filament(17,4,72,5),filament(17,3,72,5))
})

test('Pixi pool stays bounded on repeated launches, clears on reset and releases children',()=>{
  const {a,t,repeat}=setup(0,'lightning',1.5,60)
  const art=Object.fromEntries(['orb','flash','streak','ring'].map(k=>[k,Texture.WHITE]))
  const layer=new ThunderLayer(art),units=a.shown.map(()=>new Sprite())
  const draw=()=>layer.draw(t,a,units,320,570)
  let count
  for(let run=0;run<4;run++){
    repeat()
    while(t.active){
      t.advance(15)
      draw()
    }
    count??=layer.children.length
    assert.equal(layer.children.length,count)
    assert.ok(count>3&&count<12)
    repeat()
    t.advance(575)
    draw()
    a.reset()
    t.reset(320,570)
    draw()
    assert.ok(layer.children.filter(c=>c instanceof Sprite).every(c=>!c.visible))
  }
  const children=layer.children.slice()
  layer.destroy()
  assert.ok(layer.shade.destroyed&&children.every(c=>c.destroyed))
  for(const unit of units)unit.destroy()
})

test('art uses BASE_URL, one decode per 512 canvas, and releases partial loads on failure',async ctx=>{
  const {lightningArt}=await import('../src/scene/lightningArt.ts')
  const urls=[]
  let fail=false
  ctx.after(()=>{delete globalThis.Image;delete globalThis.document})
  globalThis.Image=class {
    async decode(){
      urls.push(this.src)
      if(fail&&this.src.endsWith('flash.jpg'))throw Error('missing')
    }
  }
  globalThis.document={createElement:()=>({getContext:()=>({
    drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(512*512*4)}),putImageData(){}
  })})}
  const art=await lightningArt('/game/')
  assert.equal(new Set(urls).size,4)
  assert.equal(urls.length,4)
  assert.ok(urls.every(url=>url.startsWith('/game/art/lightning/lightning-')))
  for(const tex of Object.values(art)){
    assert.equal(tex.width,512)
    assert.equal(tex.height,512)
    assert.equal(tex.source.autoGenerateMipmaps,false)
    tex.destroy(true)
  }
  fail=true
  ctx.mock.method(console,'warn',()=>{})
  const destroy=ctx.mock.method(Texture.prototype,'destroy')
  assert.equal(await lightningArt('/game/'),undefined)
  assert.deepEqual(destroy.mock.calls.map(c=>c.arguments),[[true],[true]])
})
