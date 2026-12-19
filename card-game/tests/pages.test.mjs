import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

test('tracker worker bypasses the game and retains its own navigation fallback', () => {
  const scope = 'https://example.org/shtab2/'
  const handlers = {}
  const self = {registration:{scope}, addEventListener: (name, fn) => {handlers[name] = fn}}
  vm.runInNewContext(readFileSync(new URL('../../scripts/worker.js',import.meta.url),'utf8'),
    {self, URL, release:'test', assets:['index.html'], caches:{open:async()=>({match:async()=>true})}})
  for(const [path,expected] of [['card-game/sandbox/',false],['card-game/',false],['card-game',false],['activity',true],['',true]]){
    let caught=false
    handlers.fetch({request:{url:scope+path,method:'GET',mode:'navigate'},respondWith(){caught=true}})
    assert.equal(caught,expected,path)
  }
})

test('the tracker leaves all preview entry points and assets to Pages',()=>{
  const scope='https://example.org/shtab2/'
  const handlers={}
  const self={registration:{scope},addEventListener:(key,fn)=>{handlers[key]=fn}}
  vm.runInNewContext(readFileSync(new URL('../../scripts/worker.js',import.meta.url),'utf8'),
    {self,URL,release:'test',assets:['index.html'],caches:{open:async()=>({match:async()=>true})}})
  for(const path of ['','arena/','decks/','collection/','assets/test.js']){
    handlers.fetch({request:{url:scope+'card-game/preview/'+path,method:'GET',mode:'navigate'},respondWith(){assert.fail(path)}})
  }
})
