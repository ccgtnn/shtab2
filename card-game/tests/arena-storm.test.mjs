import test from 'node:test'
import assert from 'node:assert/strict'
import {storm} from '../src/arena/storm.ts'
import {spells} from '../src/animation/magic.ts'

test('storm skips invisible flashes but keeps clouds and the visible flash',()=>{
  const cast={kind:'tempest',wait:0}
  const g={spells:{magic:{pending:[cast]},contacts:new Map()},arena:{tracks:[],enemyHero:0},
    field:{points:[{x:195,y:70,r:35}]}}
  const b={w:390,hand:{field:700},mid:350}
  const art={clouds:['sky','sky'],flash:'flash',streak:'arc'}
  const calls=[]
  const pen={save(){},restore(){},translate(){},rotate(){},fillRect(){},
    createLinearGradient:()=>({addColorStop(){}}),drawImage(key){calls.push(key)}}
  const sample=ms=>{
    calls.length=0
    cast.wait=spells.tempest.charge-ms
    storm(pen,g,b,art)
    return calls.filter(key=>key==='flash').length
  }
  assert.equal(sample(0),0)
  assert.equal(calls.length,0)
  assert.equal(sample(200),0)
  assert.equal(calls.length,10)
  assert.equal(sample(500),5)
  assert.equal(calls.filter(key=>key==='sky').length,10)
})
