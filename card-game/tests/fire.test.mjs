import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Sprite,Texture} from 'pixi.js'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {presets} from '../src/animation/presets.ts'
import {projectile,fireTiming} from '../src/animation/firePath.ts'
import {rim} from '../src/scene/aim.ts'
import {FireLayer} from '../src/scene/fire.ts'
import {FireAudio} from '../src/fireAudio.ts'
import mix from '../public/audio/fire/mix.json' with {type:'json'}

const kinds=['fireball','meteor']
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
function board(n=7){
  const a=new Arena(n),t=new Timeline(a,deathDefaults)
  t.reset(320,580)
  const cast=(kind,to,power=1)=>t.fire.start(a,t.points,kind,to,power,presets.medium)
  return {a,t,cast}
}

test('one exact contact on the visible rim and no collateral damage, including hero',()=>{
  for(const kind of kinds)for(const id of [7,10,13,14]){
    const {a,t,cast}=board()
    const before=a.shown.slice()
    const {contactMs}=mix[kind]
    assert.ok(!cast(kind,a.ownHero))
    assert.ok(cast(kind,id))
    t.advance(contactMs-1)
    assert.deepEqual(a.shown,before)
    const hits=t.advance(1)
    assert.deepEqual(hits.map(h=>h.to),[id])
    const s=t.fire.shots[0]
    assert.equal(s.age,0)
    const {b,point}=s.impact
    near(distance(point,b),b.r)
    near(distance(point,s.head),s.head.r)
    near(distance(t.sample(hits[0]).m.point,point),0)
    before[id]=Math.max(0,before[id]-(kind==='meteor'?6:3))
    assert.deepEqual(a.shown,before)
    assert.equal(t.deaths.length,before[id]?0:1)
    assert.equal(t.advance(340).length,0)
    assert.ok(!a.busy(id)&&t.fire.shots.length===1)
    assert.deepEqual(t.advance(5000),[])
    assert.ok(!t.active)
  }
})

test('edge targets, hero clearance, growth, acceleration and contact geometry',()=>{
  for(const [width,height] of [[320,580],[375,720],[320,380],[1280,640],[800,330]]){
    for(let n=1;n<=7;n++){
      const {a,t}=board(n)
      t.resize(width,height)
      const own=rim(t.points[a.ownHero]),enemy=rim(t.points[a.enemyHero])
      for(const id of [...a.row(1),a.enemyHero])for(const kind of kinds){
        const target=rim(t.points[id]),hero=id===a.enemyHero
        const side=target.x<=width/2?1:-1
        const sample=u=>projectile(kind,side,u,{target,hero,own,enemy,frame:{width,height}})
        const start=sample(0),end=sample(1)
        near(distance(end,target),end.r+target.r)
        if(kind==='meteor'){
          assert.ok(start.y<0&&end.r>start.r*2)
          assert.ok((start.x-target.x)*side>0)
        }
        assert.ok(distance(end,sample(.9))>distance(start,sample(.1)))
        for(let j=0;j<100;j++){
          const p=sample(j/100)
          assert.ok(distance(p,target)>p.r+target.r)
          if(!hero)assert.ok(distance(p,enemy)>=p.r+enemy.r)
        }
      }
    }
  }
})

test('independent attack during flight, 7→6 history and collision independent of FPS',()=>{
  for(const kind of kinds){
    function run(step){
      const {a,t,cast}=board()
      cast(kind,12)
      t.advance(fireTiming[kind].charge)
      assert.ok(a.attack(0,7))
      const hits=[]
      for(let left=fireTiming[kind].flight;left>0;){
        const dt=Math.min(left,step)
        hits.push(...t.advance(dt))
        left-=dt
        if(left<1e-9)break
      }
      t.advance(1e-8).forEach(h=>hits.push(h))
      assert.deepEqual(hits.map(h=>h.to),[7,12])
      const s=t.fire.shots[0]
      const {b,point}=s.impact
      near(distance(b,point),b.r)
      return [...s.trail,s.head]
    }
    const expected=run(5000)
    for(const step of [4.25,16.67,33.33,115]){
      const actual=run(step)
      assert.equal(actual.length,expected.length)
      actual.forEach((p,i)=>near(distance(p,expected[i]),0))
    }
  }
})

test('charge cancellation, blocked launch and delayed audio stay on the same timeline',()=>{
  for(const kind of kinds)for(const id of [7,9]){
    const {a,t,cast}=board()
    const events=[]
    t.fire.onCue=(_,phase)=>events.push(phase)
    cast(kind,id)
    assert.ok(a.attack(1,id))
    t.advance(505)
    if(id===7){
      assert.deepEqual(events,['start','cancel'])
      assert.ok(!t.fire.shots.length)
      continue
    }
    const rush=mix[kind].layers[1].offsetMs-fireTiming[kind].charge
    assert.deepEqual(events,['start'])
    t.advance(rush)
    assert.deepEqual(events,['start','rush'])
    assert.equal(t.advance(fireTiming[kind].flight-rush).length,1)
    assert.deepEqual(events,['start','rush','contact'])
  }
})

test('pause, simultaneous spells, reset during flight, reusable ribbons and sprite cleanup',()=>{
  const {a,t,cast}=board()
  const art=Object.fromEntries(['core','burst','rock','trail','haze'].map(k=>[k,Texture.WHITE]))
  const layer=new FireLayer(art)
  const units=a.shown.map(()=>new Sprite())
  const draw=()=>layer.draw(t.fire.shots,a,t.points,units,320,580)
  let count
  for(let i=0;i<3;i++){
    cast('fireball',8)
    cast('meteor',12)
    for(let ms=0;ms<2100;ms+=10){
      t.advance(10)
      draw()
      if(ms===410){
        const before=JSON.stringify(t.fire.shots)
        a.paused=true
        t.advance(10000)
        assert.equal(JSON.stringify(t.fire.shots),before)
        a.paused=false
        const paths=layer.children.filter(c=>c.visible&&c.vertices)
        assert.equal(paths.length,2)
        for(const path of paths)assert.ok(path.vertices.every(Number.isFinite))
      }
    }
    assert.equal(layer.visible,false)
    count??=layer.children.length
    assert.equal(layer.children.length,count)
    a.reset()
    t.reset(320,580)
  }
  cast('meteor',10)
  t.advance(600)
  draw()
  a.reset()
  t.reset(320,580)
  draw()
  assert.ok(!layer.visible&&!t.active)
  const children=layer.children.slice()
  layer.destroy()
  assert.ok(children.every(s=>s.destroyed))
  units.forEach(s=>s.destroy())
})

test('eight unique MP3, partial decode failure, pitch-safe scheduling and stop',async ctx=>{
  const urls=[],played=[],bus={}
  ctx.mock.method(globalThis,'fetch',async url=>{
    urls.push(url)
    return {ok:true,arrayBuffer:async()=>url.split('/').at(-1).split('.')[0]}
  })
  const audio={
    currentTime:0,state:'running',
    async decodeAudioData(key){if(key==='embers')throw Error();return key},
    createBufferSource(){return {
      connect(g){return this.g=g},start(when){this.when=when;played.push(this)},
      stop(){this.stopped=true},disconnect(){this.off=true}
    }},
    createGain(){return {gain:{},connect(b){assert.equal(b,bus)},disconnect(){this.off=true}}}
  }
  const fx=new FireAudio(mix)
  await Promise.all([fx.connect(audio,bus,'/base/'),fx.connect(audio,bus,'/base/')])
  assert.equal(urls.length,8)
  for(const kind of kinds){
    const layer=mix[kind].layers.find(l=>l.sample==='rush')
    played.length=0
    audio.currentTime=1
    fx.cue({id:-1,kind},'rush',1,.45,700)
    fx.cue({id:-2,kind},'rush',1,0,700)
    assert.equal(played.length,1)
    near(played[0].when,1+.7*layer.offsetMs/mix[kind].contactMs)
    near(played[0].g.gain.value,.45*layer.gain)
    fx.stop()
  }
  assert.ok(urls.every(u=>u.startsWith('/base/audio/fire/')))
  for(const speed of [.25,1,2])for(const kind of kinds){
    const {a,t,cast}=board()
    played.length=0
    audio.currentTime=0
    t.fire.onCue=(s,event)=>fx.cue(s,event,speed)
    cast(kind,9)
    a.attack(0,9)
    const delay=505-fireTiming[kind].charge
    const rush=fx.rushAt(kind)+delay,contact=mix[kind].contactMs+delay
    audio.currentTime=rush/1000/speed
    t.advance(rush)
    audio.currentTime=contact/1000/speed
    t.advance(contact-rush)
    const expected=mix[kind].layers.filter(l=>l.sample!=='embers')
    assert.deepEqual(played.map(v=>v.buffer),expected.map(l=>l.sample))
    played.forEach((v,i)=>{
      const {offsetMs,gain}=expected[i]
      near(v.when,(offsetMs?offsetMs+delay:0)/1000/speed)
      near(v.g.gain.value,gain)
      assert.equal(v.playbackRate,undefined)
    })
    fx.stop()
    assert.ok(played.every(v=>v.stopped&&v.off&&v.g.off))
  }
})

test('sandbox first selection matches double lightning',()=>{
  assert.match(readFileSync('sandbox/index.html','utf8'),/value="double" selected/)
})

test('large step crosses launch, rush and a single lethal contact, resize keeps live rim',()=>{
  for(const kind of kinds){
    const {a,t,cast}=board()
    const events=[]
    t.fire.onCue=(s,phase)=>events.push(phase)
    cast(kind,7)
    t.advance(385)
    t.resize(1080,525)
    const [h]=t.advance(mix[kind].contactMs-385)
    assert.equal(h.to,7)
    const {b,point}=t.fire.shots[0].impact
    assert.deepEqual(b,rim(t.points[7]))
    near(distance(point,b),b.r)
    assert.equal(t.deaths.length,1)
    t.advance(4000)
    assert.deepEqual(events,['start','rush','contact'])
    a.reset()
    t.reset(320,580)
    cast(kind,7)
    assert.equal(t.advance(10000).length,1)
    assert.deepEqual(events.slice(3),events.slice(0,3))
    assert.ok(!t.active)
  }
})

test('additive alpha preserves the premultiplied glow and removes the black background',async()=>{
  const {additiveAlpha}=await import('../src/scene/lightningArt.ts')
  const data=new Uint8ClampedArray([0,0,0,255,40,20,8,255,200,140,60,128])
  const before=data.slice()
  additiveAlpha({getImageData:()=>({data}),putImageData(){}},3,1)
  assert.equal(data[3],0)
  for(let i=0;i<12;i+=4)for(let j=i;j<i+3;j++){
    assert.ok(Math.abs(data[j]*data[i+3]-before[j]*before[i+3])<255)
  }
})
