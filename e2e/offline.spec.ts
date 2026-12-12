import {openData} from './data-status'
import {checkDataStatus} from './data-status'
import { test, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { extname } from 'node:path'

test('Манифест, первый запуск и повторный вход без сети',async({page,context})=>{
  await page.goto('./')
  const manifest=await page.evaluate(async()=>{
    const link=document.querySelector<HTMLLinkElement>('link[rel=manifest]')!
    const response=await fetch(link.href)
    return response.json()
  })
  expect(manifest.display).toBe('standalone')
  expect(manifest.scope).toBe('./')
  for(const icon of manifest.icons){
    const size=await page.evaluate(async src=>{
      const img=new Image()
      img.src=src
      await img.decode()
      return img.width+'x'+img.height
    },icon.src)
    expect(size).toBe(icon.sizes)
  }
  await page.evaluate(async()=>{await navigator.serviceWorker.ready})
  await checkDataStatus(page,'Доступно офлайн')
  await page.close()
  await context.setOffline(true)
  const offline=await context.newPage()
  await offline.goto('./')
  await expect(offline.getByText('+ Дело',{exact:true})).toBeVisible()
  await offline.getByRole('navigation').getByText('Активность').click()
  await expect(offline.getByText('Расчёт дисциплины')).toHaveCount(0)
  await offline.locator('.activity-tabs').getByText('Привычки').click()
  await offline.getByText('Расчёт баллов').click()
  await expect(offline.getByRole('region',{name:'Индекс'})).toContainText('Текущий индекс')
  await offline.reload()
  await expect(offline.getByRole('region',{name:'Индекс'})).toContainText('Текущий индекс')
  await offline.goto('./#/settings/app')
  await expect(offline.getByText('Без сети')).toBeVisible()
})

test('Обновление не закрывает форму и не удаляет сторонние кэши',async({page,context})=>{
  let version=1
  const types:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'}
  const server=createServer((req,res)=>{
    const asset=req.url?.split('?')[0]?.replace(/^\/shtab2\//,'')||'index.html'
    if(!/^[\w./-]+$/.test(asset)||asset.includes('..')) return res.writeHead(400).end()
    try {
      // The old entry and lazy route disappear from the server on redeploy.
      if(version===2&&/^assets\/(index|BodySummary)-/.test(asset))return res.writeHead(404).end()
      const bytes=readFileSync('dist/'+asset.replace('assets/v2-','assets/'))
      res.writeHead(200,{'Content-Type':types[extname(asset)]||'application/octet-stream','Cache-Control':'no-store'})
      if(!/\.(js|html)$/.test(asset))return res.end(bytes)
      let text=bytes.toString()
      if(asset==='sw.js')text=text.replace('const release = "', 'const release = "'+version+'-')
      if(version===2)text=text.replace(/(index|BodySummary)-(?=[\w-]+\.(js|css))/g,'v2-$1-')
      res.end(text)
    } catch { res.writeHead(404).end() }
  })
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const addr=server.address()
    if(!addr||typeof addr==='string') throw Error('Нет адреса')
    await page.goto('http://127.0.0.1:'+addr.port+'/shtab2/')
    await page.evaluate(async()=>{await caches.open('other-app');await navigator.serviceWorker.ready})
    await openData(page)
    await page.getByText('Начать с чистого листа').click()
    await page.getByText('+ Дело').click()
    await page.locator('dialog input').fill('Не потерять')
    version++
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
    await page.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting)
    await expect(page.locator('dialog input')).toHaveValue('Не потерять')
    await page.getByRole('button',{name:'Сохранить',exact:true}).click()
    await checkDataStatus(page)
    await page.getByLabel('Настройки',{exact:true}).click()
    await page.getByRole('link',{name:/Обновление/}).click()
    const reloaded=page.waitForEvent('domcontentloaded')
    await page.getByText('Обновить сейчас').click()
    await reloaded
    await expect.poll(()=>page.evaluate(async()=>(await caches.keys()).filter(k=>k.startsWith('shtab2-shell-')))).toEqual([expect.stringContaining('v1-2-')])
    expect(await page.evaluate(()=>caches.has('other-app'))).toBeTruthy()
    await page.getByRole('navigation').getByText('Сегодня').click()
    await expect(page.getByText('+ Дело',{exact:true})).toBeVisible()
    await expect(page.locator('script[src*="v2-index-"]')).toHaveCount(1)
    await context.setOffline(true)
    await page.getByRole('navigation').getByText('Тело').click()
    await expect(page.locator('.body-summary')).toBeVisible()
    await page.getByRole('navigation').getByText('Активность').click()
    await expect(page.getByText('Не потерять',{exact:true})).toBeVisible()
  } finally {server.closeAllConnections();server.close()}
})

test('Кэш содержит все JS и CSS, новые маршруты и график доступны после отключения',async({page,context})=>{
  await page.goto('./')
  await checkDataStatus(page,'Доступно офлайн')
  const cached=await page.evaluate(async()=>{
    const key=(await caches.keys()).find(k=>k.startsWith('shtab2-shell-'))!
    return (await (await caches.open(key)).keys()).map(r=>new URL(r.url).pathname.split('/').pop())
  })
  for(const file of readdirSync('dist/assets').filter(f=>/\.(js|css)$/.test(f)))expect(cached).toContain(file)
  await context.setOffline(true)
  await page.getByRole('navigation').getByText('Тело').click()
  await page.getByRole('link',{name:'Тренировки',exact:true}).click()
  await page.getByRole('button',{name:'График · Отжимания'}).click()
  await expect(page.getByLabel('Масштаб по датам')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Упражнения дома')).toBeVisible()
  await page.getByRole('link',{name:'Лекарства',exact:true}).click()
  await page.getByText('+ Добавить').click()
  await expect(page.getByLabel('Дозировка')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('link',{name:'ОКР',exact:true}).click()
  await expect(page.getByRole('slider',{name:'Уровень ОКР'})).toBeVisible()
})

test('При недоступном модуле остаётся экран восстановления',async({browser,baseURL})=>{
  const context=await browser.newContext({baseURL,serviceWorkers:'block'})
  try{
    const p=await context.newPage()
    await p.route(/BodySummary-.*\.js$/,route=>route.abort())
    await p.goto('./#/body')
    await expect(p.getByText('Не удалось загрузить раздел')).toBeVisible()
    await p.unrouteAll()
    await p.getByText('Перезагрузить приложение').click()
    await expect(p.locator('.body-summary')).toBeVisible()
  }finally{await context.close()}
})
