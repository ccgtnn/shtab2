import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { build } from 'vite'

// Только для этой сборки заменяем вычисляемые пути в загрузчиках на data URL.
// Загрузка Image и декодирование fetch(...).arrayBuffer() остаются штатными.
const section=process.argv[2]
if(section==='menu'){
  const {avatars}=await import('../src/profile/model.ts')
  const portraits=Object.fromEntries(avatars.map(id=>[id,'data:image/webp;base64,'+
    readFileSync('public/art/tokens/vb2-'+id+'.webp').toString('base64')]))
  const [{output}]=await build({configFile:false,publicDir:false,build:{
    write:false,lib:{entry:'src/profile/menu.ts',name:'profileMenu',formats:['iife']}
  },define:{__PROFILE_ART__:JSON.stringify(portraits)}})
  const js=output.find(item=>item.type==='chunk').code
  const css=output.find(item=>item.fileName.endsWith('.css')).source
  const menu=readFileSync('index.html','utf8')
    .replace(/<a href="sandbox\/boosters\/">[^<]*<\/a>/,'')
    .replace('<script type="module" src="./src/profile/menu.ts"></script>',()=>'<style>'+css+'</style><script>'+js+'</script>')
    .replace('href="lab/"','href="ai.html"')
    .replace('href="arena/"','href="battle.html"')
    .replace('href="arena/?mode=pve"','href="battle.html?mode=pve"')
    .replace('href="arena/lab.html"','href="lab.html"')
    .replace('href="sandbox/editor/"','href="editor.html"')
    .replace('href="collection/"','href="collection.html"')
    .replace('href="decks/"','href="decks.html"')

  mkdirSync('standalone',{recursive:true})
  writeFileSync('standalone/menu.html',menu)
  process.exit(0)
}
const ai=section==='ai'
const gallery=section==='collection'||section==='decks'
const frost = process.argv[2] === 'frost'
const ice = process.argv[2] === 'ice'
const editor = process.argv[2] === 'editor'
const lab=section==='lab'
const battle = lab || section === 'battle'
const cards = process.argv[2] === 'cards'
const summon = process.argv[2] === 'summon'
const heroes = process.argv[2] === 'heroes'
const creatures = process.argv[2] === 'creatures'
const loaders = new Map((gallery || ai ? [['src/workshop/artUrl.ts','art']] : editor || battle ? [['src/workshop/artUrl.ts','art'],['src/stormMixer.ts','audio/storm'],['src/fireAudio.ts','audio/fire']] : creatures ? [['src/creatures/main.ts','art']] : heroes ? [['src/heroes/main.ts','art']] : summon ? [['src/summon/art.ts','art'],['src/summon/audio.ts','audio']] : cards ? [['src/workshop/main.ts', 'art']] : [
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
    if(ai&&id.endsWith('/src/lab/main.ts')){
      return "import Simulator from './worker.ts?worker&inline'\n"+code.replace(
        "new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})","new Simulator()")
    }
    const dir = loaders.get(id)
    if (!dir) return
    const urls = {}
    const pattern = ai ? ['public/art/library/*.webp','public/art/*.webp','public/art/fire/fire-core.jpg','public/art/lightning/lightning-{flash,orb,streak}.jpg','public/art/cards/*.webp'] : (gallery || editor) && dir==='art' ? ['public/art/library/*.webp','public/art/{01,02,06,08,12,13,17,serafina,irga}.webp','public/art/cards/*.webp','public/art/fire/{fire-core.jpg,fire-trail.jpg,fire-burst.jpg,meteor-rock.webp}','public/art/lightning/lightning-{flash,orb,ring,streak}.jpg'] : editor || battle ? (dir==='art'?['public/art/library/*.webp','public/art/*.webp','public/art/cards/*.webp','public/art/fire/*.*','public/art/lightning/lightning-{flash,orb,ring,streak}.jpg']:'public/'+dir+'/*.mp3') : creatures ? ['public/art/{serafina,01,02,06,08,12,13,17}.webp','public/art/fire/fire-{trail,burst}.jpg'] : heroes ? 'public/art/{serafina.webp,irga.webp,01.webp,02.webp,06.webp,08.webp,12.webp,13.webp,cards/*.webp}' : summon ? (dir === 'art'
      ? 'public/art/{fire/*.jpg,lightning/*.jpg,cards/*.webp,01.webp,02.webp,06.webp,08.webp,12.webp,13.webp,serafina.webp}'
      : 'public/audio/{fire,storm}/*.mp3')
      : cards ? 'public/art/{cards/*.webp,08.webp,12.webp,fire/fire-core.jpg}'
      : dir === 'art' ? 'public/art/{*.webp,cards/*.webp}' : 'public/' + dir + '/*.*'
    const release=dir==='art'&&(gallery||ai||editor||battle)
    const sizes=editor?['cards','large','tokens']:['cards']
    const files=globSync(release?[...pattern,...sizes.map(size=>'public/art/'+size+'/vb2-*.webp')]:pattern,cards?{exclude:['public/art/cards/vb2-*.webp']}:undefined)
    if(release)for(const size of sizes){
      if(files.filter(f=>f.startsWith('public/art/'+size+'/vb2-')).length!==96)this.error('Неполный набор артов '+size)
    }
    for (const file of files) {
      const type = mime[extname(file)]
      if (!type) continue
      const key = file.replaceAll('\\', '/').slice('public/'.length)
      const bytes = readFileSync(file)
      // The school textures have .jpg names but contain WebP data.
      const media = (gallery || editor || battle || summon || creatures) && bytes.toString('ascii', 8, 12) === 'WEBP' ? 'image/webp' : type
      urls[key] = 'data:' + media + ';base64,' + bytes.toString('base64')
      count++
    }
    if (!creatures && dir === 'art' && Object.keys(urls).filter(key => key.startsWith('art/cards/')&&!key.startsWith('art/cards/vb2-')).length !== 8)
      this.error('Неполный комплект текстур карт')
    const source = code.replace(/(?:import\.meta\.env\.BASE_URL|base)\s*\+\s*('[^']+'[^)\n;]*)/g,
      (match, path) => path.startsWith("'" + dir + "/") ? 'embedded[' + path + ']' : match)
    if (!Object.keys(urls).length || source === code) this.error('Проверь загрузку ' + dir)
    loaders.delete(id)
    return 'const embedded = ' + JSON.stringify(urls) + ';\n' + source

  },
}

// Используем вход и оба define микшеров из vite.config.ts. dist/ не затрагиваем.
const { output } = await build({
  mode: ai ? 'ai' : lab ? 'lab' : gallery ? section : editor ? 'editor' : battle ? 'battle' : creatures ? 'creatures' : heroes ? 'heroes' : summon ? 'summon' : cards ? 'cards' : 'arena',
  base: './',
  plugins: [resources],
  build: {
    assetsInlineLimit: file => file.endsWith('.mp3') ? true : undefined,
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
  .replace('href="../"','href="menu.html"')
  .replace('href="../arena/?mode=pve"','href="battle.html?mode=pve"')
  .replace('href="../index.html"','href="menu.html"')
  .replace('id="hand-show" checked',frost||ice ? 'id="hand-show"' : 'id="hand-show" checked')
  .replace('<body>',frost ? '<body data-frost-lab>' : ice ? '<body data-ice-lab>' : '<body>')
  .replace(/<script [^>]*src="[^"]+"[^>]*><\/script>/,
    () => '<script type="module">' + js.code.replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css.source + '</style>')
if (/<(?:script|link) [^>]*(?:src|href)=/.test(html) || !html.includes('<style>') || ((ai || gallery || editor || battle || cards || heroes || creatures) ? count !== (ai ? 206 : gallery ? 114+96 : editor ? 25+89+15+288 : battle ? 25+8+7+89+96 : creatures ? 10 : heroes ? 16 : 11) || !html.includes('data:image/webp') : !html.includes('data:audio/mpeg')))
  throw new Error('Не удалось встроить ресурсы')
mkdirSync('standalone', { recursive: true })
if (summon && count !== 37) throw new Error('Неполный набор ресурсов призыва')
const target = ai ? 'standalone/ai.html' : lab ? 'standalone/lab.html' : gallery ? 'standalone/'+section+'.html' : editor ? 'standalone/editor.html' : frost ? 'standalone/frost.html' : ice ? 'standalone/ice.html' : battle ? 'standalone/battle.html' : creatures ? 'standalone/creatures.html' : heroes ? 'standalone/heroes.html' : summon ? 'standalone/summon.html' : cards ? 'standalone/cards.html' : 'standalone/index.html'
writeFileSync(target, html)
console.log(target, Buffer.byteLength(html), 'байт, ресурсов', count)
