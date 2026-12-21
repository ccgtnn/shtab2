import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {results} from './arch-stats.mjs'

const root=process.argv[2],out=join(root,'export')
mkdirSync(out,{recursive:true})
const read=(...path)=>JSON.parse(readFileSync(join(root,...path)+'.json'))
const selection=read('selection')
const rounds=[]
for(const folder of ['ice-repeat','mammoths']){
  const round=read(folder,'final')
  rounds.push(round)
  for(const key of selection.finalists){
    const checkpoints=[250,500,750,1000].map(games=>{
      const m=read(folder,key+'-'+games)
      assert.equal(m.generation*50,games)
      assert.equal(m.key,key)
      assert.equal(m.path,folder==='ice-repeat'?'ice':'mammoths')
      return m
    })
    const filename=checkpoints[0].path+'-'+key+'.json.gz'
    writeFileSync(join(out,filename),gzipSync(JSON.stringify(checkpoints),{level:9}))
  }
}
const summary=results(rounds,selection.finalists)
writeFileSync(join(out,'results.json'),JSON.stringify({selection,rounds,...summary})+'\n')
console.log(summary)
