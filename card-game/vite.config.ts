import { defineConfig } from 'vite'
import mix from './public/audio/storm/mix.json'
import fire from './public/audio/fire/mix.json'
export default defineConfig(({mode})=>({
  define:{__FIRE_MIX__:JSON.stringify(fire),__STORM_MIX__:JSON.stringify(mix)},
  base: '/shtab2/card-game/',
  build: { rollupOptions: { input: mode==='collection'||mode==='decks' ? mode+'/index.html'
    : mode==='ai' ? 'lab/index.html' : mode==='lab' ? 'arena/lab.html' : mode==='battle' ? 'arena/index.html'
    : mode==='editor' ? 'sandbox/editor/index.html'
    : mode==='arena' ? 'sandbox/index.html'
    : mode==='cards' ? 'sandbox/cards/index.html'
    : mode==='summon' ? 'sandbox/summon/index.html'
    : mode==='heroes' ? 'sandbox/heroes/index.html'
    : mode==='creatures' ? 'sandbox/creatures/index.html'
    : ['index.html','sandbox/boosters/index.html','lab/index.html','collection/index.html','decks/index.html','arena/index.html','arena/lab.html','sandbox/editor/index.html','sandbox/creatures/index.html','sandbox/creatures/burn.html','sandbox/index.html','sandbox/heroes/index.html','sandbox/cards/index.html','sandbox/summon/index.html'] } },
}))
