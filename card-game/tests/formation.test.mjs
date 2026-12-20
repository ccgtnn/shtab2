import test from 'node:test'
import assert from 'node:assert/strict'
import {BattleFormation} from '../src/arena/formation.ts'

const setup=()=>new BattleFormation({row:side=>side?[9]:[2,4]})

test('preview is a projection, repeated reads never edit a captured row',()=>{
  const formation=setup(),preview={slot:1,source:12}
  const rows=[Object.freeze([2,3,4]),Object.freeze([9,10])]
  for(let i=0;i<3;i++){
    assert.deepEqual(formation.ids(0,rows,preview),[2,12,3,4])
    assert.deepEqual(formation.ids(1,rows,preview),[9,10])
  }
  assert.deepEqual(formation.ids(0,rows),[2,3,4])
  assert.deepEqual(formation.ids(0),[2,4])
})

test('reflow detects swaps of equal size and preserves an existing request',()=>{
  const formation=setup()
  formation.settle([[2,4],[9]])
  assert.equal(formation.pending,false)
  formation.settle([[4,2],[9]])
  assert.equal(formation.pending,true)
  formation.settle([[2,4],[9]])
  assert.equal(formation.pending,true)
  formation.reset()
  assert.equal(formation.pending,false)
  formation.settle([[2,4],[9,10]])
  assert.equal(formation.pending,true)
})
