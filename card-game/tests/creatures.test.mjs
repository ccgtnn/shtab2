import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,loadProfile,profile,storageKey} from '../src/creatures/settings.ts'
import {compareRarity,compareSilence,compareFinishes,compareKnights,compareTaunts} from '../src/creatures/comparisons.ts'
import {field,applyToAll,mixRarities} from '../src/creatures/field.ts'
import {geometry,layout,extent} from '../src/scene/creature/geometry.ts'
import {fitInk,healthColor} from '../src/scene/statLayout.ts'
import {animates} from '../src/scene/creature/legend.ts'
import {positions,badgeOffset} from '../src/scene/layout.ts'

test('arena pivot, independent silhouettes and compact lower corners',()=>{
  const s=defaults('phone')
  assert.deepEqual(geometry({...s,frame:'A'}),{rx:136,ry:136,width:9,card:false})
  for(const frame of ['A','B','C','D']){
    for(const shape of ['oval','card']){
      assert.equal(geometry({...s,frame,shape,ratio:75}).rx,102)
    }
  }
  const [a,h,b]=layout({...s,attack:0})
  assert.equal(a.value,0)
  assert.equal(a.x,-h.x)
  assert.equal(a.y,h.y)
  assert.ok(b.y+b.h<h.y-h.h)
  assert.equal(layout({...s,armor:0}).length,2)
  const old=layout({...s,style:'A'})[1]
  assert.deepEqual({x:old.x,y:old.y},badgeOffset(1))
  assert.ok(old.w>h.w)
})

test('common translation and local adjustments, armor tracks health',()=>{
  const s=defaults('phone')
  const before=layout(s)
  const after=layout({...s,x:7,y:-2,tx:8,ty:3,hx:2,hy:3,ax:1,ay:-3})
  assert.deepEqual(after.map((b,i)=>[b.x-before[i].x,b.y-before[i].y]),[[15,1],[9,1],[10,-2]])
})

test('ink stays centered for one to three digits, base alone controls health color',()=>{
  for(const digits of [1,2,3]){
    const right=digits*54
    const {x,y,scale}=fitInk({actualBoundingBoxLeft:2,actualBoundingBoxRight:right,
      actualBoundingBoxAscent:72,actualBoundingBoxDescent:4},60,36)
    assert.equal(x-2,-(x+right))
    assert.equal(y-72,-(y+4))
    assert.ok(scale*(right+2)<=60&&scale*76<=36)
  }
  for(const maxHP of [12,100]){
    const s={...defaults(),hp:10,maxHP}
    assert.deepEqual([11,10,9].map(baseHP=>healthColor(s.hp,baseHP)),['#ff5252','#ffffff','#62ff91'])
  }
})

test('profile persistence isolates device and slot, rejects invalid settings',()=>{
  assert.equal(profile(390,844),'phone')
  assert.equal(profile(1200,800),'desktop')
  assert.notEqual(storageKey('phone'),storageKey('desktop'))
  const p=loadProfile(JSON.stringify({settings:{hp:9999,shape:'bad'},edits:{1:{attack:0}},count:3}))
  assert.equal(p.settings.hp,999)
  assert.equal(p.settings.shape,'circle')
  const rows=field(375,812,p.count,p.settings,p.edits)
  assert.equal(rows.find(p=>p.id===1).s.attack,0)
  assert.notEqual(rows.find(p=>p.id===8).s.attack,0)
  assert.deepEqual(loadProfile('{').settings,defaults())
})

test('arena slots and badge bounds for 1–7 per side, including extreme offsets',()=>{
  for(const [w,h] of [[320,568],[390,844],[768,1024],[1040,768],[1920,1080]]){
    for(let n=1;n<=7;n++)for(const style of ['A','B','C']){
      const items=field(w,h,n,{...defaults(),style,size:145,icons:140,shield:140,x:45,ax:45,y:45},{})
      assert.deepEqual(items.slice(0,n).map(({x,y,r})=>({x,y,r})),positions(w,h,n,1,n===7))
      assert.equal(new Set(items.slice(n).map(p=>p.y)).size,n===7?2:1)
      for(const [i,p] of items.entries()){
        assert.equal(p.y<h/2,p.s.side==='enemy')
        const reach=extent(p.s)*p.scale
        assert.ok(reach<=p.r&&p.x>=reach&&p.x+reach<=w)
        for(const q of items.slice(i+1)){
          assert.ok(Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y))>reach+extent(q.s)*q.scale)
        }
      }
    }
  }
})

test('round badges draw zero attack and center ink independently of maxHP',async()=>{
  const {stats}=await import('../src/scene/creature/stats.ts')
  const ink=[]
  const c=new Proxy({
    measureText:()=>({actualBoundingBoxLeft:1,actualBoundingBoxRight:51,
      actualBoundingBoxAscent:74,actualBoundingBoxDescent:4}),
    fillText(text,x,y){ink.push([text,x,y,this.fillStyle])}
  },{get:(target,k)=>target[k]??(()=>{})})
  stats(c,{...defaults(),style:'A',attack:0,armor:0,hp:101,baseHP:99,maxHP:150})
  assert.deepEqual(ink,[['0',-25,35,'#fff'],['101',-25,35,'#62ff91']])
})

test('shared style follows the profile after bulk edits and an individual reset',()=>{
  const s={...defaults(),frame:'C'}
  const edits={0:{frame:'D',attack:0}}
  applyToAll(edits,'frame',s)
  assert.deepEqual(edits,{0:{attack:0}})
  s.frame='B'
  delete edits[0]
  assert.ok(field(320,568,6,s,edits).every(p=>p.s.frame==='B'))
  applyToAll(edits,'armor',{...s,armor:103})
  assert.ok(field(320,568,7,s,edits).every(p=>p.s.armor===103))
})

test('desktop starts from the approved preset, saved values and phone remain independent',()=>{
  const phone=defaults('phone')
  const desktop=loadProfile(null,'desktop')
  const edits={}
  mixRarities(edits)
  assert.deepEqual(desktop,{settings:{...phone,reaction:'absorb',state:'ready',readyY:42,rebirthStyle:'B',sleepShade:0,turnSpeed:49,divinePower:67,divineDepth:68,divineGlow:0,aura:false,auraColor:'gold',auraPower:75,auraSpeed:75,auraEdge:2,auraSpread:32,cloak:false,cloakStyle:'D',transparency:23,cloakPower:47,poison:true,poisonSpeed:154,poisonIcon:'B',rebirthIcon:'C',poisonY:4,lifestealY:4,rattleY:4,rebirthY:4,chainSize:88,chainLight:31,legend:true,legendStyle:"L2",goldWidth:121,goldGlow:50,glint:69,goldSpeed:106,face:'06',size:97,thickness:101,panX:2,panY:4,
    glow:58,motion:41,speed:63,icons:93,digits:97,shield:108,ax:5,ay:2},count:3,edits})
  assert.deepEqual(loadProfile(null,'phone').settings,phone)
  assert.equal(phone.face,'02')
  assert.equal(phone.icons,100)
  const old=loadProfile(JSON.stringify({settings:{face:'08',size:106},edits:{1:{frame:'A'}}}))
  assert.equal(old.settings.size,106)
  assert.equal(old.settings.legend,false)
  assert.deepEqual(old.edits,{1:{frame:'A'}})
  assert.equal(old.settings.legendStyle,'L1')
})

test('rarity comparison changes only visual rarity, animation follows the independent switch',()=>{
  const s={...defaults(),legend:false,legendStyle:'L1',orbit:true,face:'08',state:'ready',frame:'D',style:'C',speed:0}
  const variants=compareRarity(s).map(v=>v.s)
  assert.deepEqual(variants.map(v=>v.legend?v.legendStyle:false),[false,'L1','L2','L3'])
  for(const v of variants){
    assert.deepEqual({...v,legend:false,legendStyle:'L1'},s)
    assert.equal(animates(v),v.legend)
    assert.equal(animates({...v,orbit:false}),v.legend)
    assert.equal(animates({...v,goldSpeed:0}),false)
  }
})

test('mixed and individual rarity round trip without pinning shared settings',()=>{
  const p=loadProfile(null)
  p.edits[0]={face:'06',attack:0}
  mixRarities(p.edits)
  p.edits[1]={legend:true,legendStyle:'L3',orbit:false,goldSpeed:121}
  assert.deepEqual(loadProfile(JSON.stringify(p)),p)
  const rows=field(390,844,7,p.settings,p.edits)
  assert.equal(rows.find(v=>v.id===1).s.legendStyle,'L3')
  assert.equal(rows.find(v=>v.id===3).s.legend,false)
  p.settings.legend=true
  applyToAll(p.edits,'legend',p.settings)
  assert.ok(field(390,844,7,p.settings,p.edits).every(v=>v.s.legend))
  p.settings.legendStyle='L2'
  applyToAll(p.edits,'legendStyle',p.settings)
  assert.deepEqual(p.edits[0],{face:'06',attack:0})
  assert.equal(p.edits[1].orbit,false)
  assert.ok(field(390,844,7,p.settings,p.edits).every(v=>v.s.legendStyle==='L2'))
})

test('six and seven per side reserve equal space across rarities, including maximum gold width',()=>{
  for(const [w,h] of [[320,568],[390,844],[1024,768],[1600,900]])for(const n of [6,7]){
    const edits={}
    mixRarities(edits)
    for(const s of [defaults(),{...defaults('phone'),goldWidth:140}]){
      const plain=field(w,h,n,s,{})
      const mixed=field(w,h,n,s,edits)
      for(const [i,p] of mixed.entries()){
        assert.equal(p.scale,plain[i].scale)
        const reach=extent(p.s)*p.scale
        assert.ok(reach<=p.r)
        for(const q of mixed.slice(i+1)){
          assert.ok(Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y))>reach+extent(q.s)*q.scale)
        }
      }
    }
  }
})

test('rim lights move counterclockwise at equal speed with separate slot phases',async()=>{
  const {rimAngle}=await import('../src/scene/creature/legend.ts')
  const angles=new Set()
  for(let i=0;i<14;i++){
    const a=rimAngle(i,0)
    angles.add(a%Math.PI)
    assert.ok(Math.abs(rimAngle(i,.75)-a+Math.PI)<1e-10)
  }
  assert.equal(angles.size,14)
})

test('Orbit is opt-in per legendary creature, including legacy profiles',()=>{
  for(const device of ['phone','desktop']){
    const profile=loadProfile(JSON.stringify({settings:{legend:true,legendAnimate:true},
      edits:{0:{orbit:true},1:{legendAnimate:true}}}),device)
    assert.equal(animates({...defaults(device),legend:true}),true)
    assert.equal(profile.settings.orbit,false)
    assert.equal(animates(profile.settings),true)
    assert.equal(animates({...profile.settings,glint:0}),false)
    const restored=loadProfile(JSON.stringify(profile),device)
    assert.equal(animates({...restored.settings,glint:0,...restored.edits[0]}),true)
    assert.equal(animates({...restored.settings,glint:0,...restored.edits[1]}),false)
  }
})

test('taunt comparison pairs steel and gold and keeps a suppressed silhouette',()=>{
  for(const taunt of ['none','active','suppressed']){
    const variants=compareTaunts({...defaults(),taunt})
    assert.deepEqual(variants.map(v=>v.s.legend),[false,true,false,true,false,true])
    assert.deepEqual(variants.map(v=>v.s.tauntStyle),['T1','T1','T2','T2','T3','T3'])
    assert.ok(variants.every(v=>v.s.taunt===(taunt==='none'?'active':taunt)))
  }
})

test('silence preserves slot, rarity and inner glint for all shield shapes',()=>{
  for(const shape of ['circle','oval','card'])for(const tauntStyle of ['T1','T2','T3','A','B','C','D','E','F']){
    const s={...defaults(),shape,tauntStyle,taunt:'active',guardWidth:115,guardHeight:115}
    const muted={...s,taunt:'suppressed'}
    assert.equal(extent(muted),extent(s))
    assert.ok(extent(s)>=215*1.15)
    assert.equal(animates(muted),true)
    assert.deepEqual(layout(muted),layout(s))
  }
})

test('old profiles have no shield and per-slot suppression survives export',()=>{
  assert.equal(loadProfile('{"settings":{"legend":true}}').settings.taunt,'none')
  const p=loadProfile(JSON.stringify({settings:{taunt:'active'},edits:{0:{taunt:'suppressed',ghost:28}}}))
  const rows=field(320,568,7,p.settings,p.edits)
  assert.equal(rows.find(v=>v.id===0).s.ghost,28)
  assert.ok(rows.every(v=>v.s.taunt===(v.id?'active':'suppressed')&&extent(v.s)*v.scale<=v.r))
})

test('six knight silhouettes keep rarity, suppression and profile selection',()=>{
  for(const legend of [false,true])for(const taunt of ['none','active','suppressed']){
    const s={...defaults(),legend,taunt}
    const variants=compareKnights(s)
    assert.deepEqual(variants.map(v=>v.s.tauntStyle),['A','B','C','D','E','F'])
    for(const v of variants){
      assert.equal(v.s.legend,legend)
      assert.equal(v.s.taunt,taunt==='none'?'active':taunt)
      assert.deepEqual(loadProfile(JSON.stringify({settings:v.s})).settings,v.s)
    }
  }
})

test('shield finishes retain minimum dimensions, shape and rarity across reload',()=>{
  for(const device of ['phone','desktop']){
    const s=defaults(device)
    assert.deepEqual([s.tauntStyle,s.guardWidth,s.guardHeight,s.finish],['B',90,90,'plain'])
    const variants=compareFinishes(s)
    assert.equal(new Set(variants.map(v=>v.s.finish)).size,6)
    for(const v of variants){
      assert.deepEqual({...v.s,finish:s.finish},{...s,taunt:'active'})
      assert.deepEqual(loadProfile(JSON.stringify({settings:v.s}),device).settings,v.s)
    }
    assert.equal(compareFinishes({...s,tauntStyle:'T1'})[0].s.tauntStyle,'T1')
  }
})

test('silence previews never invent a shield or change stats, rarity or health',async()=>{
  const {shieldState}=await import('../src/scene/creature/silence.ts')
  for(const legend of [false,true]){
    const base={...defaults(),legend}
    const variants=compareSilence(base)
    assert.equal(variants.length,6)
    for(const {s} of variants){
      assert.equal(s.legend,legend)
      assert.deepEqual(layout(s),layout(base))
      assert.equal(shieldState(s),s.taunt==='none'?'none':'suppressed')
      assert.equal(shieldState({...s,silence:'off'}),s.taunt)
    }
  }
})
test('legacy muted slots get chains, explicit choices survive reload',()=>{
  const p=loadProfile(JSON.stringify({settings:{taunt:'suppressed'},edits:{1:{taunt:'suppressed'},2:{silence:'C',taunt:'none'}}}))
  assert.equal(p.settings.silence,'A')
  assert.equal(p.edits[1].silence,'A')
  assert.equal(p.edits[2].silence,'C')
  assert.deepEqual(loadProfile(JSON.stringify(p)),p)
})
