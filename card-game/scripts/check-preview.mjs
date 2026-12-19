import {readFileSync,statSync} from 'node:fs'
import {strict as assert} from 'node:assert'

const base='/shtab2/card-game/preview/'
for(const entry of ['','arena/','decks/','collection/','sandbox/editor/']){
  const html=readFileSync('dist/'+entry+'index.html','utf8')
  assert.match(html,/VoidBreakers II/i)
  for(const [,url] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)){
    assert.ok(url.startsWith(base),url)
    assert.ok(statSync('dist/'+url.slice(base.length)).size>0,url)
  }
}
const lite=readFileSync('dist/Battle_Lite.html','utf8')
assert.ok(Buffer.byteLength(lite)<10_000_000)
assert.match(lite,/id="handLayer"/)
assert.doesNotMatch(lite,/<(?:script|link) [^>]*(?:src|href)=/)
assert.match(readFileSync('dist/revision.txt','utf8').trim(),/^[a-f0-9]{40}$/)

// A missing menu destination must fail the preview before it reaches Pages.
const menu=readFileSync('dist/index.html','utf8')
for(const route of ['arena/#duel','collection/','decks/','sandbox/editor/']){
  assert.ok(menu.includes('href="'+route+'"'),route)
}
assert.match(lite,/data:audio\/mpeg;base64,/)
assert.match(lite,/data:image\/webp;base64,/)
