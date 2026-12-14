import { posix as path } from 'node:path'

// Paths are relative to each application's own root. Each uses its own TypeScript.
export function sourceImport(ts, file, node, pure = false) {
  const dynamic = ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
  const spec = node.moduleSpecifier ?? (dynamic ? node.arguments[0]
    : ts.isImportTypeNode(node) ? node.argument.literal
    : ts.isExternalModuleReference(node) ? node.expression : undefined)
  if (!spec && !dynamic) return
  if (!spec || !ts.isStringLiteralLike(spec)) throw Error('Нужен строковый импорт: '+file)
  const name = spec.text.replaceAll('\\','/').split(/[?#]/)[0]
  const target = name.startsWith('.') ? path.join(path.dirname(file),name)
    : path.normalize(name).replace(/^\//,'')
  if (target === '..' || target.startsWith('../') || target.startsWith('card-game/') ||
      target.startsWith('@fs/') || (pure && (!name.startsWith('.') || !isPure(target))))
    throw Error('Запрещённый импорт: '+file+' → '+spec.text)
  return spec
}

export function isPure(file) {
  return /^src\/(animation|core|rules|domain|logic|engine)\//.test(file) ||
    /^src\/scene\/(layout|aim)(\.ts)?$/.test(file)
}
