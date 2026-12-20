import test from 'node:test'
import assert from 'node:assert/strict'
import {visuals,preset,validActionFx} from '../src/domain/actionFx.ts'
import {library,choosePrimary,profileLayer,previewTargets} from '../src/editor/actionLibrary.ts'

test('Библиотека обоих слоёв содержит каждый эффект ровно один раз',()=>{
  assert.deepEqual(Object.values(library).flat().sort(),Object.keys(visuals).sort())
})
test('Собственная копия общего эффекта сохраняет вариант, звук, второй слой и цепь',()=>{
  const fx={...preset('strike'),variant:'heavy',strike:{material:'auto'},extra:{at:'impact',effect:preset('fire')},spread:{mode:'chain',ms:350}}
  const own=choosePrimary(fx,'strike')
  assert.deepEqual(own,fx)
  assert.notEqual(own.extra,fx.extra)
  const next=choosePrimary(fx,'ice')
  assert.deepEqual(next,{...preset('ice'),spread:fx.spread,extra:fx.extra})
  assert.ok(validActionFx(next))
})
test('Возврат профиля снимает правки только выбранного слоя',()=>{
  const fx={...preset('shield'),variant:'B',divinePower:35,guardVoice:'C',armorVolume:0,extra:{at:'start',effect:{...preset('ice'),variant:'stream',iceIntensity:0}}}
  assert.deepEqual(profileLayer(fx),{...preset('shield'),extra:fx.extra})
  assert.deepEqual(profileLayer(fx.extra.effect),{...preset('ice'),variant:'stream'})
  assert.equal(fx.extra.effect.iceIntensity,0)
})
test('Портрет исчезает только при настоящем уничтожении, массовое уничтожение показывает ряд',()=>{
  assert.deepEqual(previewTargets('damage',{target:'enemyUnits'},false),{several:true,spread:true,destroy:false})
  assert.deepEqual(previewTargets('destroy',{target:'allOthers'},false),{several:true,spread:false,destroy:true})
  assert.deepEqual(previewTargets('burn',{target:'everyone'},false),{several:true,spread:false,destroy:false})
  for(const key of ['groupStats','allies'])assert.deepEqual(previewTargets(key,{},false),{several:true,spread:false,destroy:false})
})
