import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'

function dependencies(file,seen=new Set()){
  if(seen.has(file))return seen
  seen.add(file)
  const source=readFileSync(file,'utf8')
  for(const [,ref] of source.matchAll(/(?:from\s*|import\s*|src=|href=)['"](\.[^'"]+\.(?:ts|css))['"]/g))
    dependencies(join(dirname(file),ref),seen)
  return seen
}
for(const section of ['arena','collection','decks']){
  test(section+' is a standalone entry without sibling interfaces',()=>{
    const files=dependencies(section+'/index.html')
    assert.ok(files.has('src/'+section+'/main.ts'))
    for(const path of files){
      if(!path.startsWith('src/'+section+'/'))assert.doesNotMatch(path,/^src\/(arena|decks|collection|editor)\//)
    }
    if(section==='arena'){
      assert.doesNotMatch(readFileSync('arena/index.html','utf8'),/buildDeck|id="builder"|deckName|openEditor/)
    }
  })
}

test('players start at deck selection and never import lab controls',()=>{
  const game=readFileSync('arena/index.html','utf8')
  assert.match(game,/id="lobby"/)
  assert.doesNotMatch(game,/id="(controls|panel|variant|full|copy|restart|\w+Demo)"|Компоновка арены/)
  for(const file of dependencies('arena/index.html'))assert.doesNotMatch(file,/\/(stateDemo|controls|lab)\.ts$/)
  const menu=readFileSync('index.html','utf8')
  assert.doesNotMatch(menu.split('</main>')[0],/sandbox|lab\.html|#duel/)
  const footer=menu.split('<footer')[1]
  for(const route of ['sandbox/editor/','arena/lab.html']){
    assert.ok(footer.includes('href="'+route+'"'))
    assert.match(readFileSync(route.endsWith('/')?route+'index.html':route,'utf8'),/<script type="module"/)
  }
  assert.match(readFileSync('arena/lab.html','utf8'),/id="controls"/)
})

test('AI lab has a separate entry and the arena never loads training or its UI',()=>{
  const trainer=dependencies('lab/index.html')
  assert.ok(trainer.has('src/lab/main.ts'))
  for(const ref of trainer)assert.doesNotMatch(ref,/^src\/(arena|editor|collection|decks)\/main.ts$/)
  for(const ref of dependencies('arena/index.html'))assert.doesNotMatch(ref,/^src\/lab\//)
  assert.match(readFileSync('index.html','utf8'),/href="lab\/"/)
})
