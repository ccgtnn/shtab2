import { graph, affected } from './graph.mjs'
const nodes = graph()
const arg = process.argv[2]
if (arg==='--validate') console.log('Границы модулей проверены')
else if (!arg) for (const [name,node] of nodes) console.log(name,node.files.length,'→',[...node.deps].join(', ') || '—',node.lazy.size?'· по запросу: '+node.lazy.size:'')
else if (arg.startsWith('src/') || arg==='--hotspots') {
  const edges = new Map([...nodes.values()].flatMap(node=>[...node.imports]))
  if (arg==='--hotspots') {
    const counts = new Map()
    for (const [file,deps] of edges) {
      if (file.endsWith('.test.ts')) continue
      for (const dep of deps) counts.set(dep,(counts.get(dep)??0)+1)
    }
    console.log('Прямые потребители без тестов')
    for (const [file,count] of [...counts].sort((a,b)=>b[1]-a[1]).slice(0,10)) console.log(count,file)
  } else {
    if (!edges.has(arg)) throw Error('Файл отсутствует в графе: '+arg)
    const parents = [...edges].filter(([,deps])=>deps.has(arg)).map(([file])=>file)
    console.log(arg, '\nИмпортирует:', [...edges.get(arg)].join(', ') || '—',
      '\nИмпортируют напрямую:', parents.filter(file=>!file.endsWith('.test.ts')).join(', ') || '—')
    console.log('Прямые тесты:', parents.filter(file=>file.endsWith('.test.ts')).join(', ') || '—')
  }
}
else {
  const node=nodes.get(arg)
  if (!node) throw Error('Неизвестный модуль: '+arg)
  if(node.lazy.size)console.log('По запросу:',[...node.lazy].sort().join(', '))
  console.log(node.files.join('\n'), '\nAPI:',node.api.join('\n'), '\nЗависимости:',[...node.deps],
    '\nПотребители:',affected(nodes,[arg]).slice(1),'\nПроверка: npm run check -- '+arg)
}
