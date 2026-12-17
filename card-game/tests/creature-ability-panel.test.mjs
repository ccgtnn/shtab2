import test from 'node:test'
import assert from 'node:assert/strict'
import {abilityPanel} from '../src/creatures/abilityPanel.ts'
import {defaults} from '../src/creatures/settings.ts'

function panel(t){
  const button={},loop={checked:false},toggle={hidden:true,setAttribute(){}}
  const bar={querySelector:key=>({button,input:loop,'#toggleStates':toggle})[key]}
  const previous=globalThis.document
  globalThis.document={querySelector:key=>key==='#abilityDemo'?bar:{}}
  t.after(()=>{if(previous===undefined)delete globalThis.document
    else globalThis.document=previous})
  const calls=[]
  const sync=abilityPanel((kind,repeat)=>calls.push([kind,repeat]),()=>calls.push('stop'))
  const show=(owner,settings={})=>sync('poison',{...defaults(),...settings},false,false,owner)
  show('desktop/0')
  return {button,loop,calls,show}
}

test('one poison attack can be cancelled or restored without starting another attack',t=>{
  const {button,calls}=panel(t)
  button.onclick()
  assert.equal(button.textContent,'Вернуть')
  button.onclick()
  assert.equal(button.textContent,'Атака ядом')
  assert.deepEqual(calls,[['poison',false],'stop'])
})

test('switching from a single attack to a loop respects profile, slot and silence',t=>{
  const {button,loop,calls,show}=panel(t)
  button.onclick()
  loop.checked=true
  loop.onchange()
  assert.deepEqual(calls,[['poison',false],['poison',true]])
  assert.equal(button.textContent,'Атака ядом')
  assert.ok(show('desktop/0',{poisonSpeed:130}))
  for(const owner of ['desktop/1','phone/1']){
    assert.equal(show(owner),false)
    assert.equal(loop.checked,false)
    loop.checked=true
    loop.onchange()
  }
  assert.equal(show('phone/1',{silence:'A'}),false)
  assert.ok(button.disabled&&loop.disabled&&!loop.checked)
})
