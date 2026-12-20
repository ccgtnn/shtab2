import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,validActionFx,variants} from '../src/domain/actionFx.ts'
import {choices,groups} from '../src/creatures/settings.ts'
import {appearance,traitProfile} from '../src/workshop/appearance.ts'

test('all guard and wind variants work independently in both action layers',()=>{
  assert.deepEqual(variants.taunt,choices.tauntStyle)
  assert.deepEqual(variants.windfury,choices.windStyle)
  for(const variant of Object.keys(choices.tauntStyle)){
    const shield={...preset('taunt'),variant,finish:'damask',guardWidth:115,guardHeight:90,relief:0}
    for(const windStyle of Object.keys(choices.windStyle)){
      const wind={...preset('windfury'),variant:windStyle,windColor:'gold',windDirection:'ccw',windSpeed:0}
      for(const [first,effect] of [[wind,shield],[shield,wind]])
        assert.ok(validActionFx({...first,extra:{at:'impact',effect}}))
    }
  }
})
test('invalid trait fields, demo flags and counters are rejected on either layer',()=>{
  for(const [visual,name] of [['taunt','Щит провокации'],['windfury','Неистовство ветра']]){
    for(const [key,,min,max] of groups[name]){
      if(key==='ghost')continue
      for(const n of [min,max,min-1,max+1,min+.1]){
        const effect={...preset(visual),[key]:n}
        assert.equal(validActionFx(effect),n===min||n===max)
        assert.equal(validActionFx({...preset('heal'),extra:{at:'start',effect}}),n===min||n===max)
        assert.ok(!validActionFx({...preset('heal'),[key]:n}))
      }
    }
    for(const extra of [{windLeft:'2'},{taunt:'active'},{windColor:'blue'},{finish:'__proto__'},{ghost:5},{windDirection:'left'}])
      assert.ok(!validActionFx({...preset(visual),...extra}))
  }
})
test('rarity overrides keep workshop values and ignore demo state',()=>{
  const style=appearance(k=>k.includes('creatures')?JSON.stringify({settings:{windSpeed:0,windfury:true,taunt:'active'},
    byRarity:{legend:{windfury:{windSpeed:155},taunts:{tauntStyle:'T3'}}}}):null)
  assert.equal(style.unit.windSpeed,0)
  assert.equal(style.unit.windfury,false)
  assert.equal(style.unit.taunt,'none')
  assert.equal(traitProfile(style,false).windSpeed,0)
  assert.equal(traitProfile(style,true).windSpeed,155)
  assert.equal(traitProfile(style,true).tauntStyle,'T3')
  const fresh=appearance(()=>null)
  assert.equal(traitProfile(fresh,true).windColor,'gold')
  assert.equal(traitProfile(fresh,false).windColor,'white')
})

import {traitLevel} from '../src/scene/creature/traitAction.ts'
test('action traits settle at contact and disappear on the common clock',()=>{
  for(const ms of [250,700,1800]){
    assert.deepEqual([-1,0,ms,ms+200,ms+400,ms+500].map(t=>traitLevel(t,ms)),[0,0,1,.5,0,0])
  }
})
