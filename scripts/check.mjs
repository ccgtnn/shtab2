import { execFileSync } from 'node:child_process'
import { graph, affected, zone } from './graph.mjs'
const nodes = graph()
let roots=process.argv.slice(2)
if (roots.includes('--affected')) {
  roots=[]
  try {
    const base=process.env.BASE_REF || 'HEAD'
    const files=['diff --name-only '+base,'ls-files --others --exclude-standard']
      .flatMap(args=>execFileSync('git',args.split(' '),{encoding:'utf8'}).trim().split('\n')).filter(Boolean)
    if(files.every(f=>f.startsWith('src/modules/') && nodes.has(zone(f)))) roots=files.map(zone)
  } catch { console.log('Полная проверка без git-базы') }
}
for(const key of roots) if(!nodes.has(key)) throw Error('Неизвестный модуль: '+key)
const selected=roots.length ? affected(nodes,roots) : [...nodes.keys()]
const files=selected.flatMap(n=>nodes.get(n).files)
const tests=files.filter(f=>f.endsWith('.test.ts'))
const run=(cmd,...args)=>execFileSync(cmd,args,{stdio:'inherit'})
console.log('Проверка:',selected.join(', '))
run('eslint',...roots.length ? files : ['src','scripts'])
run('vue-tsc','--noEmit')
run('vitest','run',...tests,'scripts/graph.test.mjs')
