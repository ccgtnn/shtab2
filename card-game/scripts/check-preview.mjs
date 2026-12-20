import {globSync,readFileSync,statSync} from 'node:fs'
import {strict as assert} from 'node:assert'

const base='/shtab2/card-game/preview/'
for(const entry of ['','arena/','lab/','decks/','collection/','sandbox/boosters/']){
  const html=readFileSync('dist/'+entry+'index.html','utf8')
  assert.match(html,/VoidBreakers II/i)
  for(const [,url] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)){
    assert.ok(url.startsWith(base),url)
    assert.ok(statSync('dist/'+url.slice(base.length)).size>0,url)
  }
}
assert.match(readFileSync('dist/revision.txt','utf8').trim(),/^[a-f0-9]{40}$/)

// A missing menu destination must fail the preview before it reaches Pages.
const menu=readFileSync('dist/index.html','utf8')
for(const route of ['arena/?mode=pve','arena/','sandbox/editor/','arena/lab.html','lab/','collection/','decks/']){
  assert.ok(menu.includes('href="'+route+'"'),route)
}
assert.match(readFileSync('dist/arena/index.html','utf8'),/id="lobby"/)
assert.match(readFileSync('dist/arena/lab.html','utf8'),/id="controls"/)
assert.match(readFileSync('dist/sandbox/editor/index.html','utf8'),/VoidBreakers II/)


// Pages serves the original recordings separately. Standalone embeds them.
const recordings=globSync('dist/assets/*.mp3').map(file=>readFileSync(file))
for(const file of globSync('src/{heroes,frost}/*.mp3')){
  const original=readFileSync(file)
  assert.ok(recordings.some(bytes=>bytes.equals(original)),file)
}
