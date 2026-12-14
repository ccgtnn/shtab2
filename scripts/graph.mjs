import { sourceImport } from './imports.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { posix as path } from 'node:path'
import { parse } from '@vue/compiler-sfc'
import ts from 'typescript'

export const zone = file => file.match(/^src\/modules\/([^/]+)/)?.[1] ?? file.split('/')[1]

export function edge(from, to) {
  const a = zone(from), b = zone(to)
  if (a === b) return
  if (b === 'app' || a === 'shared' || (b !== 'shared' && to !== 'src/modules/'+b+'/index.ts'))
    throw Error('Запрещённый импорт: '+from+' → '+to)
}

function typeOnly(x) {
  if (x.isTypeOnly || x.importClause?.isTypeOnly) return true
  if (x.importClause?.name) return false
  const list = x.importClause?.namedBindings?.elements ?? x.exportClause?.elements
  return list?.length > 0 && list.every(item=>item.isTypeOnly)
}

export function graph() {
  const files = readdirSync('src',{recursive:true}).filter(f=>/\.(vue|ts)$/.test(f))
    .map(f=>'src/'+f.replaceAll('\\','/')).sort()
  const imports = new Map(files.map(file=>[file,new Set()]))
  const nodes = new Map()
  for (const file of files) {
    const name = zone(file)
    if (!nodes.has(name)) nodes.set(name,{files:[],imports:new Map(),deps:new Set(),api:[],lazy:new Set()})
    const node = nodes.get(name)
    node.files.push(file)
    node.imports.set(file,imports.get(file))
    let source = readFileSync(file,'utf8')
    if (file.endsWith('.vue')) {
      const {descriptor:d} = parse(source)
      source = [d.script,d.scriptSetup].map(s=>s?.content).join('\n')
    }
    const tree = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
    function visit(x) {
      if (file.endsWith('/index.ts') && ts.isExportDeclaration(x)) node.api.push(x.getText(tree))
      const dynamic=ts.isCallExpression(x) && x.expression.kind===ts.SyntaxKind.ImportKeyword
      const spec=sourceImport(ts,file,x)
      const lazy=dynamic && !file.endsWith('.test.ts')
      if(lazy && (!spec||!ts.isStringLiteral(spec)||!spec.text.startsWith('.')))
        throw Error('Ожидается относительный путь к компоненту: '+file)
      if (spec && ts.isStringLiteral(spec) && spec.text.startsWith('.')) {
        const dest = path.join(path.dirname(file),spec.text)
        const target = [dest,dest+'.ts',dest+'/index.ts'].find(f=>imports.has(f))
        if (target) {
          edge(file,target)
          if (!typeOnly(x)) imports.get(file).add(target)
          if(lazy){
            if(name!=='app'||zone(target)!=='app'||!target.endsWith('.vue'))throw Error('Динамический импорт вне UI: '+file)
            node.lazy.add(target)
          }
          if (zone(target)!==name) node.deps.add(zone(target))
        }
      }
      ts.forEachChild(x,visit)
    }
    visit(tree)
  }
  checkCycles(imports)
  checkCycles(new Map([...nodes].map(([name,node])=>[name,node.deps])))
  return nodes
}

export function checkCycles(dependencies) {
  const visited = new Set()
  function check(key, stack=[]) {
    if (stack.includes(key)) throw Error('Цикл: '+[...stack,key].join(' → '))
    if (visited.has(key)) return
    for (const dep of dependencies.get(key)) check(dep,[...stack,key])
    visited.add(key)
  }
  for (const name of dependencies.keys()) check(name)
}

export function affected(nodes, roots) {
  const result = new Set(roots)
  for (const name of result)
    for (const [key,node] of nodes) if (node.deps.has(name)) result.add(key)
  return [...result]
}
