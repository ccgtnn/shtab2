import test from 'node:test'
import assert from 'node:assert/strict'
import {draftHistory} from '../src/editor/draftHistory.ts'
import {moveStep,insertStep,removeStep} from '../src/editor/stepOrder.ts'

const seq=()=>({target:'chosenUnit',steps:[
 {op:'spend',amount:4},{op:'damage',amount:{from:'previous',factor:2}},
 {op:'draw',amount:1,when:'positive'},{op:'heal',amount:1}]})

test('draft history isolates saved values, groups typing, clears redo on a fork',()=>{
 const original=seq(),h=draftHistory(original)
 const draft=structuredClone(original),input={}
 draft.steps[0].amount=1
 h.push(draft,input)
 draft.steps[0].amount=15
 h.push(draft,input)
 assert.deepEqual(h.undo(),original)
 assert.ok(!h.canUndo&&h.canRedo)
 const again=h.redo()
 assert.equal(again.steps[0].amount,15)
 again.steps[0].amount=6
 assert.deepEqual(h.undo(),original)
 h.push(again)
 assert.ok(!h.canRedo)
 assert.equal(original.steps[0].amount,4)
})
test('step operations protect dependencies and follow the edited object',()=>{
 const s=seq()
 assert.equal(moveStep(s,1,-1),false)
 assert.equal(moveStep(s,0,1),false)
 assert.equal(removeStep(s,0),false)
 assert.equal(moveStep(s,3,1),false)
 const saved=s.steps[2]
 assert.ok(moveStep(s,2,1))
 assert.equal(s.steps[3],saved)
 assert.ok(moveStep(s,3,-1))
 assert.ok(insertStep(s,2,s.steps[1]))
 s.steps[2].amount.factor=7
 assert.equal(s.steps[1].amount.factor,2)
 assert.ok(removeStep(s,2))
 assert.deepEqual(s,seq())
})
test('empty chains, ninth step and incompatible recipient fail without changing the draft',()=>{
 const s={target:'free',steps:[{op:'armor',amount:1}]}
 assert.equal(removeStep(s,0),false)
 assert.equal(insertStep(s,0,{op:'heal',amount:1}),false)
 for(let i=1;i<8;i++)assert.ok(insertStep(s,i,s.steps[0]))
 assert.equal(insertStep(s,8,s.steps[0]),false)
 assert.equal(s.steps.length,8)
})
