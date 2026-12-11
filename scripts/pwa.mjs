import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'

const source = readFileSync('dist/mark.svg','utf8')
for(const size of [180,192,512]){
  const bytes = new Resvg(source,{fitTo:{mode:'width',value:size}}).render().asPng()
  writeFileSync('dist/icon-'+size+'.png', bytes)
  if(size===512) writeFileSync('dist/maskable-512.png',bytes)
}

// Cache only shipped UI files, never arbitrary requests or exports.
const files = ['index.html','manifest.webmanifest','mark.svg','icon-180.png','icon-192.png','icon-512.png','maskable-512.png',
  ...readdirSync('dist/assets').sort().filter(s=>/\.(js|css|woff2|svg|png)$/.test(s)).map(s=>'assets/'+s)]
const template=readFileSync('scripts/worker.js','utf8')
const digest=createHash('sha256').update(template)
for(const file of files) digest.update(file).update(readFileSync('dist/'+file))
const hash=digest.digest('hex').slice(0,20)
writeFileSync('dist/sw.js','const release = "'+hash+'"\nconst assets = '+JSON.stringify(files)+'\n'+template)
