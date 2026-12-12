import { graph, affected } from './graph.mjs'
const nodes = graph()
const arg = process.argv[2]
if (arg==='--validate') console.log('Границы модулей проверены')
else if (!arg) for (const [name,node] of nodes) console.log(name,node.files.length,'→',[...node.deps].join(', ') || '—',node.lazy.size?'· по запросу: '+node.lazy.size:'')
else {
  const node=nodes.get(arg)
  if (!node) throw Error('Неизвестный модуль: '+arg)
  if(node.lazy.size)console.log('По запросу:',[...node.lazy].sort().join(', '))
  console.log(node.files.join('\n'), '\nAPI:',node.api.join('\n'), '\nЗависимости:',[...node.deps],
    '\nПотребители:',affected(nodes,[arg]).slice(1),'\nПроверка: npm run check -- '+arg)
}
