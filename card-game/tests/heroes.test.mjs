import {holdGesture} from '../src/heroes/touch.ts'
import {stateNames,powerKey,demoPhase,dropPose,bleedPhase} from '../src/scene/states/model.ts'
import {frameClock} from '../src/heroes/timeline.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,desktop,restore,fields,dropFields,limits,materials} from '../src/heroes/settings.ts'
import {badges,fitInk} from '../src/scene/statLayout.ts'
import {markers,pick} from '../src/heroes/markers.ts'
import {previewCard} from '../src/heroes/cards.ts'
import {placement} from '../src/heroes/preview.ts'

test('Hero stats hide zero attack and shield, keep health',()=>{
  assert.deepEqual(badges({...defaults,attack:0,armor:0}).map(b=>b.kind),['hp'])
})
test('Ink fits and stays centered for asymmetric glyphs',()=>{
  for(const value of [1,9,10,30,99,100]){
    const width=String(value).length*56
    const metrics={actualBoundingBoxLeft:-6,actualBoundingBoxRight:width+6,
      actualBoundingBoxAscent:73,actualBoundingBoxDescent:1}
    const {scale,x,y}=fitInk(metrics,60,52)
    assert.ok(width*scale<=60 && 74*scale<=52)
    assert.equal(x+width/2+6,0)
    assert.equal(y,36)
    assert.ok(badges({...defaults,armor:value}).find(b=>b.kind==='armor').w<=55)
  }
})
test('Extreme offsets keep stats separated, within preview and away from face',()=>{
  for(const x of [-14,14])for(const y of [-14,14])
  for(const ax of [-18,18])for(const ay of [-12,16]){
    const list=badges({...defaults,x,y,ax,ay,icons:120,shield:120,armor:100,attack:100,hp:100})
    for(const [i,b] of list.entries()){
      assert.ok(Math.abs(b.x)+b.w<=224 && Math.abs(b.y)+b.h<=224)
      assert.ok(Math.hypot(b.x,b.y)-Math.max(b.w,b.h)>60)
      for(const other of list.slice(i+1))
        assert.ok(Math.abs(b.x-other.x)>=b.w+other.w || Math.abs(b.y-other.y)>=b.h+other.h)
    }
  }
})
test('Profiles reject invalid keys, fractional and out-of-range values',()=>{
  for(const [key,,min,max] of fields){
    for(const n of [min,max])assert.equal(restore({required:30,hp:1,[key]:n})[key],n)
    for(const n of [min-1,max+1,min+.5])assert.equal(restore({[key]:n})[key],defaults[key])
  }
  assert.deepEqual(restore({variant:'Z',face:'other',ally:1}),defaults)
})

test('Desktop preset fills missing values without replacing saved choices',()=>{
  assert.deepEqual(restore(null,desktop),{...defaults,death:'C',deathVoice:'C',victory:'C',deathMs:2250,victoryMs:2850,matchPower:64,reaction:'buff',cloak:false,cloakStyle:'C',variant:'C',sphere:'B',
    bleed:true,dropX:51,dropY:-42,dropSize:111,dropGlow:37,faction:'Бирюзовый',shield:95,
    secretSize:113,questSize:102,angle:29,material:'C3',secrets:5,quest:false,attack:26,armor:26,digits:88,x:-10,y:-4,ax:9,ay:14})
  assert.deepEqual(restore({...defaults,variant:'C'},desktop),{...defaults,variant:'C'})
  assert.equal(restore({progress:21,required:7}).progress,7)
  assert.equal(restore({quest:'yes'}).quest,false)
})
test('Shield follows health along the right rim',()=>{
  for(const armor of [1,9,10,30,99,100]){
    const [hp,,shield]=badges({...desktop,armor})
    const gap=hp.y-hp.h-shield.y-shield.h
    assert.ok(gap>=3 && gap<=8)
    assert.ok(shield.x>=hp.x && shield.x-hp.x<hp.w)
    assert.ok(shield.x-shield.w>=66)
  }
})
test('Center goes to the main quest, otherwise the first available marker',()=>{
  assert.deepEqual(markers(defaults),[])
  for(const [quest,secrets,mini,kind] of [
    [true,5,1,'quest'],[false,1,1,'secret'],[false,0,1,'mini'],[false,1,0,'secret'],
  ]){
    const first=markers({...desktop,quest,secrets,mini})[0]
    assert.equal(first.kind,kind)
    assert.equal(first.x,0)
    assert.equal(first.y,-144)
  }
})
test('Markers alternate left and right on the frame without crossing stats',()=>{
  for(let secrets=0;secrets<=5;secrets++)for(const quest of [true,false])for(const mini of [0,1,2,3])
  for(const ay of [-12,16])for(const ax of [-18,18])for(const x of [-14,14])for(const armor of [0,100]){
    const s={...desktop,secrets,quest,mini,ax,ay,x,y:-14,icons:120,shield:120,armor}
    const list=markers(s)
    assert.deepEqual(list.map(m=>m.kind),[
      ...(quest?['quest']:[]),...Array(secrets).fill('secret'),...Array(mini).fill('mini'),
    ].slice(0,5))
    for(const [i,m] of list.entries()){
      assert.ok(Math.abs(Math.hypot(m.x,m.y+8)-136)<1e-8)
      assert.equal(Math.sign(m.x),i===0?0:i%2?-1:1)
      if(i>1)assert.ok(Math.abs(m.x)>Math.abs(list[i-2].x))
      for(const n of list.slice(i+1))assert.ok(Math.hypot(m.x-n.x,m.y-n.y)>m.r+n.r)
      for(const b of badges(s)){
        assert.ok(Math.hypot(Math.max(0,Math.abs(m.x-b.x)-b.w),Math.max(0,Math.abs(m.y-b.y)-b.h))>m.r+2)
      }
    }
  }
})

test('Classic positions and sizes survive at default spacing',()=>{
  const [center,left,right]=markers({...defaults,quest:true,secrets:2})
  assert.equal(center.r,36)
  assert.equal(left.r,26)
  assert.equal(left.x,-right.x)
  assert.ok(Math.abs(right.x-136*Math.sin(28*Math.PI/180))<1e-6)
})
test('Five markers fit at extreme sizes, spacing and shield height',()=>{
  for(const angle of [12,24,42])for(const secretSize of [60,150])
  for(const questSize of [60,150])for(const miniSize of [60,150]){
    const s={...desktop,armor:100,quest:true,secrets:2,mini:2,icons:120,shield:120,y:-14,ay:-12,
      angle,secretSize,questSize,miniSize}
    const list=markers(s)
    assert.equal(list.length,5)
    for(const [i,m] of list.entries()){
      assert.ok(m.r>0 && m.y<0)
      for(const n of list.slice(i+1))assert.ok(Math.hypot(m.x-n.x,m.y-n.y)>m.r+n.r)
      for(const b of badges(s))assert.ok(Math.hypot(Math.max(0,Math.abs(m.x-b.x)-b.w),Math.max(0,Math.abs(m.y-b.y)-b.h))>m.r+2)
    }
  }
})
test('Legacy mini switch migrates and new settings round trip',()=>{
  assert.equal(restore({mini:true}).mini,1)
  assert.equal(restore({mini:false}).mini,0)
  const s={...desktop,secrets:1,mini:3,sphere:'B',faction:'Бирюзовый',angle:32,ring:9,questSize:150,miniSize:60,secretSize:120}
  assert.deepEqual(restore(JSON.parse(JSON.stringify(s))),s)
  assert.deepEqual(restore({sphere:'Z',faction:'unknown'}),defaults)
})

test('Pointer selects the same card after a quest shifts its slot',()=>{
  const s={...desktop,faction:'Разные',quest:false,secrets:3,mini:1}
  const initial=markers(s)
  const moved=markers({...s,quest:true})
  assert.equal(new Set(moved.map(m=>m.id)).size,5)
  assert.equal(new Set(initial.slice(0,5).map(m=>m.faction)).size,3)
  for(const m of initial){
    const next=moved.find(n=>n.id===m.id)
    assert.equal(next.faction,m.faction)
    assert.equal(pick(moved,next.x,next.y),m.id)
    assert.equal(previewCard(m.id,s).faction,m.faction)
  }
  assert.equal(pick(moved,0,0),undefined)
  assert.equal(previewCard(initial[0].id,defaults),undefined)
  assert.ok(markers({...s,faction:'Багровый'}).slice(0,3).every(m=>m.faction==='Багровый'))
})
test('Enemy secrets expose no identity, art, cost or effect, quests stay public',()=>{
  const s={...desktop,quest:true,secrets:1,mini:1,ally:false}
  const [main,secret,mini]=markers(s)
  const hidden=previewCard(secret.id,s)
  assert.deepEqual(Object.keys(hidden).sort(),['description','faction','hidden','title'])
  assert.equal(hidden.title,'Секрет')
  assert.ok(previewCard(secret.id,{...s,ally:true}).art)
  assert.match(previewCard(main.id,s).description,/3 \/ 5/)
  assert.ok(previewCard(mini.id,s).art)
})

test('Preview fits narrow screens and stays beside the hero when space permits',()=>{
  for(const [w,h] of [[320,568],[720,360],[1440,900]]){
    const hero={left:w/2-90,top:h/2-90,width:180,height:180}
    const p=placement(w,h,hero,w/2,h/2-60)
    assert.ok(p.left>=0 && p.top>=0 && p.left+p.width<=w && p.top+p.width*528/348<=h)
    assert.ok(p.top>=h/2-36 || p.top+p.width*528/348<=h/2-84 || p.left+p.width<=w/2-24 || p.left>=w/2+24)
    if(w>=720)assert.equal(p.score,0)
  }
})

test('Dynamic limits preserve every occupied slot and cap legacy profiles in display order',()=>{
  for(const quest of [false,true])for(let secrets=0;secrets<=5;secrets++)for(let mini=0;mini<=3;mini++){
    const old={quest,secrets,mini}
    const count=secrets+mini+Number(quest)
    let warned=false
    const s=restore(old,desktop,()=>{warned=true})
    const cap=limits(s)
    assert.equal(warned,count>5)
    assert.equal(cap.used,Math.min(count,5))
    assert.equal(s.quest,quest)
    assert.equal(s.secrets,Math.min(secrets,5-Number(quest)))
    assert.equal(s.mini,cap.used-s.secrets-Number(quest))
    assert.equal(cap.secrets,5-s.mini-Number(quest))
    assert.equal(cap.mini,Math.min(3,5-s.secrets-Number(quest)))
    assert.equal(cap.canQuest,s.secrets+s.mini<5)
    assert.deepEqual(old,{quest,secrets,mini})
  }
})
test('Frame choices round trip without moving markers or stats',()=>{
  for(const material of Object.keys(materials)){
    const s={...desktop,material,animate:false,intensity:73,speed:145}
    assert.deepEqual(restore(JSON.parse(JSON.stringify(s))),s)
    assert.deepEqual(markers(s),markers(desktop))
    assert.deepEqual(badges(s),badges(desktop))
  }
  assert.equal(restore({material:'unknown'}).material,'C')
  const legacy=restore({variant:'D',mini:true,attack:7},desktop)
  assert.deepEqual([legacy.variant,legacy.secrets,legacy.quest,legacy.mini,legacy.attack],['D',0,false,1,7])
})

test('Materials share one frame clock and skip hidden time',()=>{
  const frames=new Map()
  let visibility,sequence=0
  const times=[]
  globalThis.document={hidden:false,addEventListener:(_,fn)=>{visibility=fn}}
  globalThis.requestAnimationFrame=fn=>{frames.set(++sequence,fn);return sequence}
  globalThis.cancelAnimationFrame=id=>frames.delete(id)
  function advance(now){
    assert.equal(frames.size,1)
    const fn=frames.get(sequence)
    frames.clear()
    fn(now)
  }
  try{
    const clock=frameClock()
    clock([t=>times.push(t),t=>times.push(t)],150)
    advance(0)
    advance(1000)
    document.hidden=true
    visibility()
    assert.equal(frames.size,0)
    document.hidden=false
    visibility()
    advance(8000)
    assert.deepEqual(times,[0,0,1.5,1.5,1.5,1.5])
    assert.equal(clock.seconds(),1)
    clock([()=>false],100)
    advance(8100)
    assert.equal(frames.size,0)
    clock([],100)
    assert.equal(frames.size,0)
  }finally{
    delete globalThis.document
    delete globalThis.requestAnimationFrame
    delete globalThis.cancelAnimationFrame
  }
})

test('A vertical drag on a 320 × 568 preview scrolls until the hold wins',()=>{
  const drag=holdGesture(80,152)
  assert.equal(drag.move(81,135),'scroll')
  assert.equal(drag.hold(),false)
  const hold=holdGesture(80,152)
  assert.equal(hold.move(82,150),'pending')
  assert.equal(hold.hold(),true)
  assert.equal(hold.move(50,128),'inspect')
  assert.equal(hold.move(102,111),'inspect')
})
test('Independent states restore without changing accepted appearance',()=>{
  const saved={...desktop,material:'C',secrets:4,quest:true}
  for(const name of stateNames){
    const key=powerKey(name)
    saved[name]=true
    saved[key]=stateNames.indexOf(name)*30
    assert.equal(restore({[key]:101})[key],defaults[key])
    assert.equal(restore({[name]:'false'})[name],false)
  }
  assert.deepEqual(restore(saved,desktop),saved)
  assert.deepEqual(markers(saved),markers({...saved,bleed:false,freeze:false,divine:false,barrier:false}))
})
test('Demo runs through application and shatter, then restores the chosen state',()=>{
  for(const enabled of [true,false]){
    const demo={start:10,action:'play'}
    assert.equal(demoPhase(enabled,demo,10.5).level,1)
    assert.ok(demoPhase(enabled,demo,11.2).burst>0)
    assert.deepEqual(demoPhase(enabled,demo,12),{level:Number(enabled),burst:0,running:false})
  }
  assert.equal(demoPhase(true,{start:0,action:'apply'},0).level,0)
  assert.equal(demoPhase(false,{start:0,action:'remove'},0).level,1)
})

test('Freeze defaults to full intensity while saved powers and styles take precedence',()=>{
  for(const preset of [defaults,desktop]){
    assert.equal(restore(null,preset).freezePower,100)
    assert.equal(restore({freezePower:80},preset).freezePower,80)
    for(const bleedStyle of ['A','B','C'])for(const divineStyle of ['A','B','C']){
      const s={...preset,bleedStyle,divineStyle,dropX:-100,dropY:100,dropSize:200,dropGlow:0,dropPulse:false}
      assert.deepEqual(restore(JSON.parse(JSON.stringify(s)),preset),s)
    }
  }
  assert.deepEqual(restore({bleedStyle:'X',divineStyle:'Z',dropPulse:'false'}),defaults)
  for(const [key,,min,max] of dropFields){
    for(const n of [min,max])assert.equal(restore({[key]:n})[key],n)
    for(const n of [min-1,max+1,min+.5])assert.equal(restore({[key]:n})[key],defaults[key])
  }
})
test('Drop uses portrait units and a trigger pulses even with ambient motion disabled',()=>{
  const s={...desktop,bleed:true,dropSize:100,dropX:60,dropY:-80,dropPulse:false}
  const demo={start:1,action:'play'}
  const before={...s}
  const base=dropPose(s,0,0)
  assert.equal(Math.hypot(base.x,base.y),100)
  assert.equal(dropPose({...s,dropSize:200},0,0).scale,base.scale*2)
  assert.equal(dropPose({...s,dropSize:40},0,0).scale,base.scale*.4)
  assert.deepEqual(dropPose(s,2,0),base)
  const hit=bleedPhase(true,demo,1.5)
  assert.ok(hit.burst>.9 && hit.level===1)
  assert.ok(dropPose(s,1.5,hit.burst).scale>base.scale)
  assert.equal(bleedPhase(true,demo,3).burst,0)
  assert.equal(bleedPhase(false,{start:0,action:'remove'},.1).burst,0)
  assert.deepEqual(s,before)
})
