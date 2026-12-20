import test from 'node:test'
import assert from 'node:assert/strict'
import {audioBuffer} from '../src/audioBuffer.ts'

const url='data:audio/mpeg;base64,AA=='
test('shared audio decodes once per context and never shares output nodes',async()=>{
  let calls=0
  const ctx={async decodeAudioData(){calls++;return {}}}
  const [a,b]=await Promise.all([audioBuffer(ctx,url),audioBuffer(ctx,url)])
  assert.equal(a,b)
  assert.equal(await audioBuffer(ctx,url),a)
  assert.notEqual(await audioBuffer({...ctx},url),a)
  assert.equal(calls,2)
})
test('failed decode leaves the recording available for retry',async()=>{
  let calls=0
  const ctx={async decodeAudioData(){if(!calls++)throw Error('decode');return 42}}
  await assert.rejects(audioBuffer(ctx,url),/decode/)
  assert.equal(await audioBuffer(ctx,url),42)
})

test('HTTP errors do not reach the decoder or poison the next attempt',async t=>{
  let requests=0,decodes=0
  t.mock.method(globalThis,'fetch',async()=>++requests===1?new Response('',{status:503}):new Response('audio'))
  const ctx={async decodeAudioData(){decodes++;return 42}}
  await assert.rejects(audioBuffer(ctx,url),/503/)
  assert.equal(await audioBuffer(ctx,url),42)
  assert.equal(decodes,1)
})
