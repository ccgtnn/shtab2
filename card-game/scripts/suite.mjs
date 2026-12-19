import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const sections=['menu','battle','editor','lab','ai','collection','decks']
const assets=[],known=new Map()
function store(url){
  const hash=createHash('sha256').update(url).digest('hex')
  if(!known.has(hash))known.set(hash,assets.push(url)-1)
  return '@@VB_ASSET_'+known.get(hash)+'@@'
}
function pack(section){
  execFileSync(process.execPath,['scripts/standalone.mjs',section],{stdio:'inherit'})
  const source=readFileSync('standalone/'+section+'.html','utf8')
  return source.replace('<html ','<html data-suite ')
    .replace(/href="([a-z]+)\.html(\?[^"]*)?"/g,(_,page,query)=>{
      if(!sections.includes(page))throw Error('Unknown screen '+page)
      return 'href="?screen='+page+(query?'&amp;'+query.slice(1):'')+'"'
    })
    .replace('href="?"','href="?screen=decks"')
    .replace(/data:(?:image|audio)\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/g,store)
}
const pages=Object.fromEntries(sections.map(s=>[s,pack(s)]))
const json=JSON.stringify({pages,assets}).replaceAll('<','\\u003c')
const router=readFileSync(fileURLToPath(new URL('./suite-router.js',import.meta.url)),'utf8')
const html='<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>VoidBreakers II</title></head>'+
 '<body style="background:#080e1c;color:#ffdfab">VoidBreakers II · Загрузка…'+
 '<script type="application/json" id="bundle">'+json+'</script><script>'+router+'</script></body></html>'
writeFileSync('standalone/VoidBreakers-II.html',html)
console.log('VoidBreakers-II.html',Buffer.byteLength(html),'байт, ресурсов',assets.length)
