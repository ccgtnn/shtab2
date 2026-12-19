import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { build } from 'vite'

// Только для этой сборки заменяем вычисляемые пути в загрузчиках на data URL.
// Загрузка Image и декодирование fetch(...).arrayBuffer() остаются штатными.
const section=process.argv[2]
if(section==='menu'){
  const menu=readFileSync('index.html','utf8')
    .replace('href="arena/#duel"','href="battle.html#duel"')
    .replace('href="collection/"','href="collection.html"')
    .replace('href="decks/"','href="decks.html"')
    .replace('href="sandbox/editor/"','href="editor.html"')
  mkdirSync('standalone',{recursive:true})
  writeFileSync('standalone/menu.html',menu)
  process.exit(0)
}
const gallery=section==='collection'||section==='decks'
const frost = process.argv[2] === 'frost'
const ice = process.argv[2] === 'ice'
const editor = process.argv[2] === 'editor'
const lite=section==='battle-lite'
const battle = lite || section === 'battle'
const cards = process.argv[2] === 'cards'
const summon = process.argv[2] === 'summon'
const heroes = process.argv[2] === 'heroes'
const creatures = process.argv[2] === 'creatures'
const loaders = new Map((gallery ? [['src/workshop/cardArt.ts','art']] : editor || battle ? [['src/workshop/cardArt.ts','art'],['src/stormMixer.ts','audio/storm'],['src/fireAudio.ts','audio/fire']] : creatures ? [['src/creatures/main.ts','art']] : heroes ? [['src/heroes/main.ts','art']] : summon ? [['src/summon/art.ts','art'],['src/summon/audio.ts','audio']] : cards ? [['src/workshop/main.ts', 'art']] : [
  ['src/main.ts', 'art'],
  ['src/scene/fireArt.ts', 'art/fire'],
  ['src/scene/lightningArt.ts', 'art/lightning'],
  ['src/stormMixer.ts', 'audio/storm'],
  ['src/fireAudio.ts', 'audio/fire'],
]).map(([file, dir]) => [resolve(file).replaceAll('\\', '/'), dir]))
const mime = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' }
let count = 0
const resources = {
  name: 'standalone-resources',
  enforce: 'pre',
  transform(code, id) {
    const dir = loaders.get(id)
    if (!dir) return
    const urls = {}
    const pattern = (gallery || editor) && dir==='art' ? ['public/art/library/*.webp','public/art/{01,02,06,08,12,13,17}.webp','public/art/cards/*.webp','public/art/fire/{fire-core.jpg,fire-trail.jpg,fire-burst.jpg,meteor-rock.webp}','public/art/lightning/lightning-{flash,orb,ring,streak}.jpg'] : editor || battle ? (dir==='art'?['public/art/library/*.webp','public/art/*.webp','public/art/cards/*.webp','public/art/fire/*.*','public/art/lightning/lightning-{flash,orb,ring,streak}.jpg']:'public/'+dir+'/*.mp3') : creatures ? ['public/art/{serafina,01,02,06,08,12,13,17}.webp','public/art/fire/fire-{trail,burst}.jpg'] : heroes ? 'public/art/{serafina.webp,irga.webp,01.webp,02.webp,06.webp,08.webp,12.webp,13.webp,cards/*.webp}' : summon ? (dir === 'art'
      ? 'public/art/{fire/*.jpg,lightning/*.jpg,cards/*.webp,01.webp,02.webp,06.webp,08.webp,12.webp,13.webp,serafina.webp}'
      : 'public/audio/{fire,storm}/*.mp3')
      : cards ? 'public/art/{cards/*.webp,08.webp,12.webp,fire/fire-core.jpg}'
      : dir === 'art' ? 'public/art/{*.webp,cards/*.webp}' : 'public/' + dir + '/*.*'
    for (const file of globSync(pattern)) {
      const type = mime[extname(file)]
      if (!type) continue
      const key = file.replaceAll('\\', '/').slice('public/'.length)
      const bytes = readFileSync(file)
      // The school textures have .jpg names but contain WebP data.
      const media = (gallery || editor || battle || summon || creatures) && bytes.toString('ascii', 8, 12) === 'WEBP' ? 'image/webp' : type
      urls[key] = 'data:' + media + ';base64,' + bytes.toString('base64')
      count++
    }
    if (!creatures && dir === 'art' && Object.keys(urls).filter(key => key.startsWith('art/cards/')).length !== 8)
      this.error('Неполный комплект текстур карт')
    // Keep embedded keys for custom cards, but reuse a single placeholder.
    // The full gallery remains available in the editor and the web build.
    const omitted=[]
    if(lite&&dir==='art'){
      const keep=new Set(['warrior-04','priest-10','neutral-09'])
      for(const key of Object.keys(urls)){
        const id=key.match(/^art\/library\/(.*)\.webp$/)?.[1]
        if(id&&!keep.has(id)){omitted.push(key);delete urls[key]}
      }
      if(!urls['art/lightning/lightning-orb.jpg'])this.error('Нет общей иллюстрации')
    }
    const source = code.replace(/(?:import\.meta\.env\.BASE_URL|base)\s*\+\s*('[^']+'[^)\n;]*)/g,
      (match, path) => path.startsWith("'" + dir + "/") ? 'embedded[' + path + ']' : match)
    if (!Object.keys(urls).length || source === code) this.error('Проверь загрузку ' + dir)
    loaders.delete(id)
    const fallback=omitted.length?'for(const key of '+JSON.stringify(omitted)+')embedded[key]=embedded["art/lightning/lightning-orb.jpg"];':''
    return 'const embedded = ' + JSON.stringify(urls) + ';'+fallback+'\n' + source
  },
}

// Используем вход и оба define микшеров из vite.config.ts. dist/ не затрагиваем.
const { output } = await build({
  mode: gallery ? section : editor ? 'editor' : battle ? 'battle' : creatures ? 'creatures' : heroes ? 'heroes' : summon ? 'summon' : cards ? 'cards' : 'arena',
  base: './',
  plugins: [resources],
  build: {
    write: false, copyPublicDir: false, modulePreload: false, cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const js = output.find(item => item.type === 'chunk')
const css = output.find(item => item.fileName.endsWith('.css'))
const page = output.find(item => item.fileName.endsWith('.html'))
if (loaders.size || !js || !css || !page || output.length !== 3 || js.imports.length || js.dynamicImports.length)
  throw new Error('Ожидались все загрузчики, один JS без импортов, CSS и HTML')

const html = page.source
  .replace('href="../index.html"','href="menu.html"')
  .replace('id="hand-show" checked',frost||ice ? 'id="hand-show"' : 'id="hand-show" checked')
  .replace('<body>',frost ? '<body data-frost-lab>' : ice ? '<body data-ice-lab>' : '<body>')
  .replace(/<script [^>]*src="[^"]+"[^>]*><\/script>/,
    () => '<script type="module">' + js.code.replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css.source + '</style>')
if (/<(?:script|link) [^>]*(?:src|href)=/.test(html) || !html.includes('<style>') || ((gallery || editor || battle || cards || heroes || creatures) ? count !== (gallery ? 112 : editor ? 23+89+15 : battle ? 25+8+7+89 : creatures ? 10 : heroes ? 16 : 11) || !html.includes('data:image/webp') : !html.includes('data:audio/mpeg')))
  throw new Error('Не удалось встроить ресурсы')
mkdirSync('standalone', { recursive: true })
if (summon && count !== 37) throw new Error('Неполный набор ресурсов призыва')
if(lite&&Buffer.byteLength(html)>=10_000_000)throw Error('Облегчённый бой превышает лимит 10 МБ')
const target = lite ? 'standalone/battle-lite.html' : gallery ? 'standalone/'+section+'.html' : editor ? 'standalone/editor.html' : frost ? 'standalone/frost.html' : ice ? 'standalone/ice.html' : battle ? 'standalone/battle.html' : creatures ? 'standalone/creatures.html' : heroes ? 'standalone/heroes.html' : summon ? 'standalone/summon.html' : cards ? 'standalone/cards.html' : 'standalone/index.html'
writeFileSync(target, html)
console.log(target, Buffer.byteLength(html), 'байт, ресурсов', count)
