import { defineConfig } from 'vite'
import mix from './public/audio/storm/mix.json'
import fire from './public/audio/fire/mix.json'
export default defineConfig({
  define:{__FIRE_MIX__:JSON.stringify(fire),__STORM_MIX__:JSON.stringify(mix)},
  base: '/shtab2/card-game/',
  build: { rollupOptions: { input: 'sandbox/index.html' } },
})
