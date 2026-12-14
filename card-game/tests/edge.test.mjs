import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/animation/arena.ts'
import {Timeline} from '../src/animation/timeline.ts'
import {deathDefaults} from '../src/animation/death.ts'
import {approach,defaults,Bend,rim,frontNormal} from '../src/scene/aim.ts'
import {presets} from '../src/animation/presets.ts'
import {routeDefaults} from '../src/animation/route.ts'

test('320px: scaled attacker stays in field from windup through recovery',()=>{
 const w=320
 for(const h of [430,580,720,900])for(const from of [0,1])for(const to of [2,3,4]){
  for(const sign of [-1,-.78,.78,1])for(const params of Object.values(presets)){
   const arena=new Arena(2),timeline=new Timeline(arena,deathDefaults)
   timeline.reset(w,h)
   const a=rim(timeline.points[from]),b=rim(timeline.points[to])
   const n=frontNormal(a,b,{x:sign,y:Math.sqrt(1-sign*sign)})
   const path=approach(a,b,n,{...defaults,curve:.6},w,h,new Bend())
   arena.attack(from,to,params)
   const hit=arena.tracks[0]
   timeline.launch(hit,{...routeDefaults,lean:150},path.cubic)
   let previous
   for(let ms=0;ms<=hit.times.release;ms++){
    hit.elapsed=ms
    const {m}=timeline.sample(hit)
    const p=m.attacker,r=a.r*p.scale
    const margin=Math.min(p.x,w-p.x,p.y,h-p.y)-r
    assert.ok(margin>=-1e-5,JSON.stringify({h,from,to,sign,ms,margin}))
    for(const bx of [-98,98]){
      const x=p.x+(bx*Math.cos(p.angle)-103*Math.sin(p.angle))*r/140.5
      const y=p.y+(bx*Math.sin(p.angle)+103*Math.cos(p.angle))*r/140.5
      assert.ok(Math.min(x,w-x,y,h-y)>=54*r/140.5-1e-5)
    }
    if(ms===hit.times.contact)assert.ok(Math.abs(Math.hypot(p.x-b.x,p.y-b.y)-r-b.r)<.0001)
    if(previous)assert.ok(Math.hypot(p.x-previous.x,p.y-previous.y)<16)
    previous=p
   }
  }
 }
})
