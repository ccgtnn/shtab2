import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,validActionFx} from '../src/domain/actionFx.ts'
import {defaults} from '../src/animation/frost.ts'
import {primaryCue} from '../src/animation/actionTiming.ts'
import {appearance} from '../src/workshop/appearance.ts'

const group={...preset('freeze'),variant:'blizzard',iceIntensity:0,iceDensity:10,iceVolume:0}
const single={...preset('ice'),variant:'snow',iceIntensity:150,iceVolume:100}
test('ice settings survive both layers and enforce workshop boundaries',()=>{
 for(const variant of ['blizzard','wave','volley']){
  const layer={...group,variant}
  for(const [first,effect] of [[single,layer],[layer,single],[layer,{...group,iceDensity:150}]]){
   assert.ok(validActionFx(JSON.parse(JSON.stringify({...first,extra:{at:'impact',effect}}))))
  }
  for(const [key,min,max] of [['iceDensity',10,150],['iceIntensity',0,150],['iceVolume',0,100]]){
   for(const n of [min-1,min,max,max+1,min+.5,null,'0']){
    const effect={...layer,[key]:n}
    assert.equal(validActionFx(effect),n===min||n===max)
    assert.equal(validActionFx({...single,extra:{at:'start',effect}}),n===min||n===max)
   }
   for(const fx of [preset('freeze'),{...preset('freeze'),variant:'shell'},preset('burn')])
    assert.ok(!validActionFx({...fx,[key]:min}))
  }
 }
 assert.ok(!validActionFx({...single,iceDensity:100}))
 assert.ok(!validActionFx({...group,sound:'off'}))
 assert.ok(validActionFx({...preset('freeze'),sound:'off',variant:'wave',iceIntensity:0}))
})
test('ice sound follows visual contact even on instant abilities',()=>{
 for(const layer of [single,group])assert.equal(primaryCue(layer),layer.ms)
 assert.equal(primaryCue(preset('heal')),0)
})
test('profiles are isolated by school and never override action timing',()=>{
 const stored={...defaults('blizzard'),flightMs:1440,fresh:false,intensity:32,density:149,volume:18}
 const look=appearance(key=>key.endsWith('.blizzard')?JSON.stringify(stored):null)
 const plain={...preset('freeze'),variant:'blizzard',ms:340}
 assert.deepEqual(look.ice(plain),{intensity:32,density:149,volume:18})
 assert.deepEqual(look.ice(group),{intensity:0,density:10,volume:0})
 assert.deepEqual(look.ice({...plain,variant:'wave'}),{intensity:100,density:100,volume:72})
 assert.equal(plain.ms,340)
 const bad=appearance(()=>JSON.stringify({...stored,density:200}))
 assert.equal(bad.ice(plain).density,100)
})
test('single shots read intensity only, preserve old defaults and ignore shell profiles',()=>{
 const stored={format:'voidbreakers.ice.v1',variant:'snow',flightMs:660,intensity:0,fresh:true,volume:0}
 const look=appearance(k=>k.endsWith('.snow')?JSON.stringify(stored):null)
 assert.equal(look.ice({...preset('ice'),variant:'snow'}).intensity,0)
 assert.equal(look.ice({...preset('ice'),variant:'snow'}).volume,72)
 assert.equal(look.ice(single).intensity,150)
 assert.equal(look.ice(preset('ice')).intensity,100)
 assert.equal(look.ice(preset('freeze')).intensity,100)
 assert.equal(appearance(()=>null).ice(preset('ice')).volume,72)
})
