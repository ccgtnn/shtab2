import ts from 'typescript'
import { sourceImport } from './imports.mjs'
import {it, expect} from 'vitest'
import {edge,affected,checkCycles} from './graph.mjs'
it('блокирует обход публичного API и обратную зависимость shared',()=>{
  expect(()=>edge('src/modules/a/a.ts','src/modules/b/domain/x.ts')).toThrow()
  expect(()=>edge('src/shared/a.ts','src/modules/b/index.ts')).toThrow()
  expect(()=>edge('src/modules/a/a.ts','src/modules/b/index.ts')).not.toThrow()
})
it('вычисляет косвенных потребителей',()=>{
  const g=new Map([['today',{deps:new Set(['habits'])}],['habits',{deps:new Set(['discipline'])}]])
  expect(affected(g,['discipline'])).toEqual(['discipline','habits','today'])
})

it('показывает путь цикла внутри одной зоны и допускает общий импорт',()=>{
  const deps = new Map([['a',['b','c']],['b',['c']],['c',[]]])
  expect(()=>checkCycles(deps)).not.toThrow()
  deps.set('c',['b'])
  expect(()=>checkCycles(deps)).toThrow('b → c → b')
})

it.each([
  "import '../../card-game/src/main'",
  "export * from '/card-game/src/main'",
  "import(`../../card-game/src/main`)",
  "type T = import('../../card-game/src/main').T",
])('запрещает зависимость Штаба от игры %s', source => {
  const tree = ts.createSourceFile('test.ts',source,ts.ScriptTarget.Latest)
  function visit(node) {
    sourceImport(ts,'src/app/test.ts',node)
    ts.forEachChild(node,visit)
  }
  expect(()=>visit(tree)).toThrow('Запрещённый импорт')
})
