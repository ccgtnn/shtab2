import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {total} from './ice-stats.mjs'

const root=process.argv[2],folders=['ice-repeat','mammoths']
const load=name=>folders.map(folder=>JSON.parse(readFileSync(join(root,folder,name+'.json'))))
const keys=[...'ABCDEF']
const metrics=Object.fromEntries(keys.map(k=>[k,load('probe'+k)]))
const order=keys.slice(1)
function rank(key,i,field){
  const sign=field==='right'?-1:1
  return 1+order.filter(k=>sign*(metrics[k][i][field]-metrics[key][i][field])<0).length
}
const ranked=order.map(k=>{
  const error=rank(k,0,'brier')+rank(k,1,'brier')
  return {k,error,sum:error+rank(k,0,'right')+rank(k,1,'right')}
}).sort((a,b)=>a.sum-b.sum||a.error-b.error||a.k.localeCompare(b.k))
const shortlist=ranked.slice(0,3).map(r=>r.k)
const report={metrics,ranked}
if(process.argv.includes('--mini')){
  const mini=load('mini')
  const points=k=>total(mini.flatMap(m=>m[k]))
  shortlist.sort((a,b)=>points(b)-points(a))
  report.mini=mini
  report.finalists=shortlist.slice(0,2)
}
writeFileSync(join(root,'selection.json'),JSON.stringify(report))
console.log('A'+(report.finalists??shortlist).join(''))
