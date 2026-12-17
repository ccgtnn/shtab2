import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,chains} from '../src/creatures/settings.ts'
import {field} from '../src/creatures/field.ts'
import {combatPlan,deathProgress,reflowStart,returnProgress} from '../src/creatures/combat.ts'
import {poisonEnabled} from '../src/animation/poison.ts'
import {rattleEnabled} from '../src/animation/rattle.ts'
import {auraVisible} from '../src/scene/creature/aura.ts'
import {shieldState} from '../src/scene/creature/silence.ts'
import {places} from '../src/scene/creature/marks.ts'
import {layout,extent} from '../src/scene/creature/geometry.ts'

for(const device of ['desktop','phone']){
  const base={...defaults(device),legend:true,taunt:'active',divine:true,poison:true,
    freeze:true,bleed:true,aura:true,rattle:true,rebirth:true,reaction:'lethal'}
  test(device+' — silence suppresses triggers together without clearing configured marks',()=>{
    for(const silence of ['off',...Object.keys(chains)]){
      const s={...base,silence},saved=structuredClone(s)
      const plan=combatPlan(s,0,true)
      const enabled=silence==='off'
      assert.equal(shieldState(s),enabled?'active':'suppressed')
      for(const active of [auraVisible(s),poisonEnabled(s),rattleEnabled(plan.after),plan.returns])
        assert.equal(active,enabled)
      assert.equal(plan.after.hp,0)
      assert.equal(plan.after.armor,0)
      assert.equal(places(s).length,3)
      assert.deepEqual(s,saved)
    }
  })
  test(device+' — lethal preview completes death and rattle before the return',()=>{
    const plan=combatPlan(base,0,true)
    assert.ok(plan.returns&&rattleEnabled(plan.after))
    assert.equal(deathProgress(reflowStart),1)
    assert.equal(returnProgress(reflowStart),0)
    assert.equal(returnProgress(reflowStart+2000),1)
    assert.equal(plan.before.hp,base.hp)
  })
  test(device+' — all three marks clear stat badges across row lengths and shapes',()=>{
    const [w,h]=device==='phone'?[320,568]:[1280,720]
    for(const shape of ['circle','oval','card'])for(let count=1;count<=7;count++){
      const slots=field(w,h,count,{...base,shape},{})
      assert.equal(slots.length,2*count)
      for(const {r,scale,s} of slots){
        assert.ok(scale*extent(s)<=r)
        for(const m of places(s))for(const b of layout(s))
          assert.ok(Math.hypot(m.x-b.x,m.y-b.y)>=m.r+Math.max(b.w,b.h))
      }
    }
  })
}
