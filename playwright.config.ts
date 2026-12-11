import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir:'e2e', workers:1,
  use:{ baseURL: process.env.TEST_URL || 'http://127.0.0.1:4173/shtab2/', isMobile:true,hasTouch:true,
    launchOptions:{executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-gpu']}},
  webServer: process.env.TEST_URL ? undefined : {command:'npm run preview -- --host 127.0.0.1',url:'http://127.0.0.1:4173/shtab2/'}
})
