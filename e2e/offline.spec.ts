import { test, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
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
  await expect(page.getByText('Доступно офлайн')).toBeVisible()
  await page.close()
  await context.setOffline(true)
  const offline=await context.newPage()
  await offline.goto('./')
  await expect(offline.getByText('Быстрые действия')).toBeVisible()
  await offline.getByRole('navigation').getByText('Активность').click()
  await offline.getByText('Расчёт дисциплины').click()
  await offline.reload()
  await expect(offline.getByRole('region',{name:'Индекс'})).toContainText('Текущий индекс')
  await expect(offline.getByText('Без сети')).toBeVisible()
})

test('Обновление не закрывает форму и не удаляет сторонние кэши',async({page})=>{
  let version=1
  const types:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'}
  const server=createServer((req,res)=>{
    const asset=req.url?.split('?')[0]?.replace(/^\/shtab2\//,'')||'index.html'
    if(!/^[\w./-]+$/.test(asset)||asset.includes('..')) return res.writeHead(400).end()
    try {
      const bytes=readFileSync('dist/'+asset)
      res.writeHead(200,{'Content-Type':types[extname(asset)]||'application/octet-stream','Cache-Control':'no-store'})
      res.end(asset==='sw.js'?bytes.toString().replace('const release = "', 'const release = "'+version+'-'):bytes)
    } catch { res.writeHead(404).end() }
  })
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const addr=server.address()
    if(!addr||typeof addr==='string') throw Error('Нет адреса')
    await page.goto('http://127.0.0.1:'+addr.port+'/shtab2/')
    await page.evaluate(async()=>{await caches.open('other-app');await navigator.serviceWorker.ready})
    await page.getByText('+ Дело').click()
    await page.locator('dialog input').fill('Не потерять')
    version++
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
    await page.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting)
    await expect(page.locator('dialog input')).toHaveValue('Не потерять')
    await page.getByText('Сохранить').click()
    const reloaded=page.waitForEvent('domcontentloaded')
    await page.getByText('Обновить сейчас').click()
    await reloaded
    await expect.poll(()=>page.evaluate(async()=>(await caches.keys()).filter(k=>k.startsWith('shtab2-shell-')))).toEqual([expect.stringContaining('v1-2-')])
    expect(await page.evaluate(()=>caches.has('other-app'))).toBeTruthy()
    await expect(page.getByText('Быстрые действия')).toBeVisible()
  } finally {server.closeAllConnections();server.close()}
})
