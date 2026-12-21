import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewGame,newReview} from '../src/lab/review.ts'
import {game} from '../src/lab/series.ts'
import {scheduled} from '../src/lab/schedule.ts'
import {casesFor,learn,solves} from '../src/lab/lessons.ts'
import {winsExam} from '../src/lab/winsExam.ts'
import {initial,adjustment,validate} from '../src/ai/model.ts'
import {observe,actions} from '../src/ai/simulator.ts'
import {restore} from '../src/lab/positions.ts'
import {plan} from '../src/ai/tactics.ts'

function finish(it){
  let step
  do{step=it.next()}while(!step.done)
  return step.value
}

test('specialist learns to find the banner win within the original battle budget',()=>{
  const review=newReview('A','B',102,12)
  const {record}=finish(game(scheduled(0,102,-1,-1,false),[null,null],12))
  finish(reviewGame(review,record,0))
  const path='machine',parent=initial(path)
  const miss=review.misses[0]
  // The archived answer is neither trusted nor needed.
  miss.solution=[]
  review.misses.push(structuredClone(miss))
  assert.deepEqual(casesFor([review],'ice'),[])
  const cases=casesFor([review],path)
  assert.equal(cases.length,1)
  assert.equal(learn(initial('ice'),cases).progress,undefined)
  const {model,progress}=learn(parent,cases)
  assert.deepEqual(progress,{total:1,before:0,after:1,accepted:true})
  assert.equal(parent.examples,undefined)
  assert.equal(model.examples.length,5)
  const copy=validate(JSON.parse(JSON.stringify(model)))
  assert.deepEqual(copy,model)
  assert.ok(solves(copy,cases[0]))
  assert.equal(adjustment(copy,'ice'),undefined)
  const view=observe(restore(miss.position))
  const bonus=adjustment(copy,path)
  const before=plan(view,12),after=plan(view,12,false,bonus)
  assert.equal(before.lethal,false)
  assert.equal(after.lethal,true)
  assert.equal(after.steps[0].kind,'summon')
  assert.ok(after.visited<=12)
  assert.equal(plan(view,1,false,bonus).lethal,false)
  assert.deepEqual(plan(view,12,true,bonus),plan(view,12,true,adjustment(parent,path)))
  const moves=actions(view),original=moves.slice()
  bonus.prioritize(view,moves)
  assert.deepEqual(new Set(moves),new Set(original))
  assert.equal(learn(copy,cases).model,copy)
})

test('exam and control deals cannot become lessons even with a matching profile',()=>{
  const {position}=winsExam[0],seat=restore(position).duel.active.seat
  const path=position.decks[seat],parent=initial(path)
  const review=newReview('A','B',101,96)
  review.misses=[position.seed,200000001,1000000000].map(seed=>({position:{...position,seed},seat}))
  assert.deepEqual(casesFor([review],path),[])
  assert.equal(learn(parent,[{position,budget:96}]).model,parent)
  assert.equal(learn(initial(),[]).progress,undefined)
})

test('import requires bounded, finite examples for a specialist and preserves legacy models',()=>{
  const m=initial('ice')
  assert.deepEqual(validate(m),m)
  const valid={x:Array(m.schema.length+2).fill(0),move:'power:enemy'}
  for(const examples of [[{...valid,x:[]}],[{...valid,move:''}],[{...valid,x:valid.x.map(()=>NaN)}],Array(65).fill(valid)]){
    assert.throws(()=>validate({...m,examples}))
  }
  assert.throws(()=>validate({...initial(),examples:[valid]}))
})
