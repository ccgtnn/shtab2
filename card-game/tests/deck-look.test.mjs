import test from 'node:test'
import assert from 'node:assert/strict'
import {deckLook,saveLook,heroFrame} from '../src/shared/deckLook.ts'

test('deck decorations are independent of faction, other decks and saved hero settings',t=>{
  const values=new Map()
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)
  }})
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  })
  const original={back:'star',frame:'profile'}
  const custom={back:'ember',frame:'C4'}
  saveLook('hounds',custom)
  assert.deepEqual(deckLook('hounds'),custom)
  assert.deepEqual(deckLook('mammoths'),original)
  assert.deepEqual(heroFrame('profile'),{})
  assert.deepEqual(heroFrame('C4'),{variant:'C',material:'C4'})
  for(const raw of ['{','{"back":"constructor","frame":"C4"}','{"back":"star","frame":"bad"}']){
    values.set([...values.keys()][0],raw)
    assert.deepEqual(deckLook('hounds'),original)
  }
})
