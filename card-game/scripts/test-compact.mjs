import { spawn } from 'node:child_process'

const args = process.argv.slice(2)
const child = spawn(process.execPath, ['--test', '--test-reporter=spec',
  ...(args.length ? args : ['tests/*.test.mjs'])], {
  env: { ...process.env, FORCE_COLOR: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let output = ''
child.stdout.setEncoding('utf8').on('data', chunk => { output += chunk })
child.on('close', code => {
  const summary = output.lastIndexOf('\nℹ tests ')
  process.stdout.write(code === 0 && summary >= 0 ? output.slice(summary + 1) : output)
  process.exitCode = code ?? 1
})
