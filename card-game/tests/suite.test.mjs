import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const router=readFileSync(new URL('../scripts/suite-router.js',import.meta.url),'utf8')
const screens=['menu','battle','lab','editor','collection','decks','ai']
function openFile(search){
  const pages=Object.fromEntries(screens.map(key=>[key,key+'@@VB_ASSET_0@@']))
  const bundle=JSON.stringify({pages,assets:['!']})
  let rendered
  const document={
    addEventListener(event,ready){assert.equal(event,'DOMContentLoaded');ready()},
    getElementById(id){assert.equal(id,'bundle');return {textContent:bundle}},
    open(){},write(html){rendered=html},close(){}
  }
  const location={search}
  runInNewContext(router,{document,location,URLSearchParams})
  assert.equal(location.search,search)
  return rendered
}
test('offline file opens on the menu and only accepts bundled screens',()=>{
  for(const query of ['','?screen=unknown','?screen=constructor','?screen=__proto__'])
    assert.equal(openFile(query),'menu!')
  for(const key of screens)assert.equal(openFile('?screen='+key),key+'!')
})
test('offline navigation preserves bot mode, deck and editor trial parameters',()=>{
  assert.equal(openFile('?screen=battle&mode=pve'),'battle!')
  assert.equal(openFile('?deck=demo'),'decks!')
  assert.equal(openFile('?screen=lab&test=demo'),'lab!')
})
