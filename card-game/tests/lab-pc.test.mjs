import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {profiles} from '../src/lab/schedule.ts'
import {schema} from '../src/ai/model.ts'
import {specialize,planFor} from '../scripts/pc-specialist.mjs'
import {checkpoint} from '../scripts/pc-files.mjs'

test('PC: отдельные диапазоны для всех колод и контроля',()=>{
  const used=new Set()
  assert.equal(profiles.length,16)
  profiles.forEach(({id},index)=>{
    const p=planFor(index)
    assert.equal(p.path,id)
    assert(p.seed+500<200000000 && p.control>=1e9)
    for(const [start,count] of [[p.seed,500],[p.control,75]]){
      for(let i=0;i<count;i++){
        assert(!used.has(start+i))
        used.add(start+i)
      }
    }
  })
})

test('PC: возобновление обучения и отбора без повторов и утечки контроля',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'vb-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const store=checkpoint(dir,'progress'),seen=new Set()
  let trained=0,stop=7
  const play=(index,start,count,model,memory,trace)=>{
    if(seen.size===stop)throw Error('пауза')
    assert.equal(trace,false)
    assert.equal(count,10)
    const key=[start,!!model].join()
    assert(!seen.has(key))
    seen.add(key)
    if(start<1e9){
      assert.equal(model,null)
      memory.push(...Array(50).fill({x:Array(schema.length).fill(0),y:1}))
    }else assert.equal(memory,undefined)
    return {values:Array(count).fill(model?1:0)}
  }
  const fit=async (model,buffer)=>{
    trained++
    assert.equal(buffer.length,Math.min(250*trained,4096))
    return {...model,generation:trained}
  }
  const resume=()=>specialize(0,store,play,fit)
  await assert.rejects(resume(),/пауза/)
  assert.equal(store.read().games,70)
  stop=104
  await assert.rejects(resume(),/пауза/)
  stop=-1
  const result=await resume()
  assert(result.selection.promoted)
  assert.equal(trained,20)
  assert.equal(seen.size,130)
  assert.deepEqual(await resume(),result)
  await assert.rejects(specialize(1,store,play,fit))
})

test('PC: равенство с тактиком не даёт титул',async()=>{
  const store={read:()=>null,write:()=>{}}
  const result=await specialize(0,store,()=>({values:Array(10).fill(.5)}),
    async model=>({...model,generation:model.generation+1}))
  assert.equal(result.selection.promoted,false)
  assert.equal(result.selection.rounds.length,1)
})
