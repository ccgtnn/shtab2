import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readIce} from '../src/iceProfile.ts'

const profile={format:'voidbreakers.ice.v1',variant:'stream',flightMs:640,intensity:75,fresh:false}
test('ice profile keeps all single-target variants and zero intensity',()=>{
  for(const variant of ['shard','stream','snow'])for(const intensity of [0,75,150]){
    const value={...profile,variant,intensity}
    assert.deepEqual(readIce(JSON.stringify(value)),value)
  }
})
test('reject incomplete, unrelated and out of range settings',()=>{
  for(const text of ['{','null','[]','{}'])assert.throws(()=>readIce(text))
  for(const field of [{format:'v2'},{variant:'bolt'},{flightMs:181},{flightMs:920},{intensity:151},{intensity:'0'},{fresh:1}]){
    assert.throws(()=>readIce(JSON.stringify({...profile,...field})))
  }
})
