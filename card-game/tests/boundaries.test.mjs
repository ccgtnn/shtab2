import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'
import { isPure, sourceImport } from '../../scripts/imports.mjs'

function check(file, source) {
  const tree = ts.createSourceFile(file,source,ts.ScriptTarget.Latest)
  function visit(node) {
    sourceImport(ts,file,node,isPure(file))
    ts.forEachChild(node,visit)
  }
  visit(tree)
}

// Compile the pure subset without browser globals, including DOM and Web Audio types.
function diagnostics(files, fixture) {
  const options = {
    target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.ESNext,
    moduleResolution:ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions:true,
    strict:true, noEmit:true, types:[], lib:['lib.es2022.d.ts'], skipLibCheck:true,
  }
  const host = ts.createCompilerHost(options)
  const read = host.readFile
  host.readFile = file => fixture && file === files[0] ? fixture : read(file)
  const program = ts.createProgram(files,options,host)
  return ts.formatDiagnostics(ts.getPreEmitDiagnostics(program),host)
}

test('game sources stay independent and pure modules compile without DOM', () => {
  const files = readdirSync('src',{recursive:true})
    .filter(f=>/\.[cm]?[jt]sx?$/.test(f)).map(f=>'src/'+f.replaceAll('\\','/'))
  for (const file of files) check(file,readFileSync(file,'utf8'))
  assert.equal(diagnostics(files.filter(isPure)),'')
})

test('rejects tracker imports and presentation dependencies', () => {
  for (const source of [
    "import '../../../src/shared/a'",
    "export { x } from '../../../src/app/a'",
    "import(`../../../src/app/a`)",
    "import(name)",
    "import type { Sprite } from 'pixi.js'",
    "export * from '../scene/token'",
    "import('../audio/play')",
    "import '../ui/button'",
  ]) assert.throws(()=>check('src/animation/arena.ts',source),/импорт/)
  check('src/main.ts',"import 'pixi.js'")
  check('src/animation/arena.ts',"import '../scene/layout.ts'")
})

test('rejects DOM and audio globals', () => {
  const errors = diagnostics(['fixture.ts'],'document.title; new AudioContext()')
  assert.match(errors,/Cannot find name 'document'/)
  assert.match(errors,/Cannot find name 'AudioContext'/)
})
