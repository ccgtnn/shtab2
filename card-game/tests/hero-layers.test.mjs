import test from 'node:test'
import assert from 'node:assert/strict'
import {heroLayers} from '../src/arena/heroLayers.ts'

const stats={face:'serafina',frame:'C1',hp:30,baseHP:30,armor:0,freeze:false,attack:0,secrets:0,burning:false}
function setup(){
  let renders=0
  const get=heroLayers((side,state)=>({side,n:++renders,front:state.burning?{}:undefined}))
  return {get,count:()=>renders}
}

test('a fixed PvE player needs one portrait, local handoff needs one per side',()=>{
  const {get,count}=setup(),a={},b={}
  for(let i=0;i<50;i++){
    get(a,0,stats);get(b,1,stats)
  }
  assert.equal(count(),2)
  for(let i=0;i<50;i++){
    get(a,i%2,stats);get(b,1-i%2,stats)
  }
  assert.equal(count(),4)
  assert.notEqual(get(a,0,stats),get(b,0,stats))
  assert.notEqual(get(a,0,stats),get({},0,stats))
})

test('every visible change replaces the last layer without retaining a history',()=>{
  const {get}=setup(),player={}
  for(const [key,value] of Object.entries({face:'irga',frame:'C4',hp:29,baseHP:31,armor:1,freeze:true,attack:2,secrets:3,burning:true})){
    const before=get(player,0,stats)
    const next=get(player,0,{...stats,[key]:value})
    assert.notEqual(next,before,key)
    assert.equal(!!next.front,key==='burning')
    assert.equal(next,get(player,0,{...stats,[key]:value}))
    assert.notEqual(get(player,0,stats),before)
  }
})
