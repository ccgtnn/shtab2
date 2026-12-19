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
