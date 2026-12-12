import {openData} from './data-status'
import {test,expect,type Page} from '@playwright/test'

test.use({timezoneId:'UTC',locale:'ru-RU'})
const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true})
const card=(p:Page)=>p.getByRole('article',{name:'Отжимания'})
async function open(p:Page,clean=false){
  await p.clock.setFixedTime(new Date('2026-12-10T12:00:00Z'))
  await p.goto('./')
  if(clean){
    await openData(p)
    await p.getByText('Начать с чистого листа').click()
    await expect(p.getByRole('dialog')).toHaveCount(0)
  }
  await p.getByRole('navigation').getByText('Тело').click()
  await p.getByRole('link',{name:'Тренировки',exact:true}).click()
  await expect(card(p)).toBeVisible()
}
for(const width of [320,360,390,480]){
  test('Домашние упражнения · '+width,async({page})=>{
    await page.setViewportSize({width,height:844})
    await open(page)
    async function check(name:string){
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
      expect(await page.locator('dialog,article').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth))).toBeTruthy()
      if(width===390&&process.env.HOME_SHOTS)
        await page.screenshot({path:process.env.HOME_SHOTS+'/'+name+'.png'})
    }
    const bottom=await page.locator('article').last().boundingBox()
    expect(bottom!.y+bottom!.height).toBeLessThan((await page.getByRole('navigation').boundingBox())!.y)
    await check('main')
    await button(page,'График · Отжимания').click()
    await expect(page.locator('dialog b[aria-live]')).toContainText('20 повт.')
    await check('chart')
    await page.getByLabel('Масштаб по датам').press('ArrowRight')
    await expect(page.locator('dialog svg')).toHaveAttribute('aria-valuemax','5')
    await page.getByLabel('Масштаб по датам').press('End')
    await expect(page.locator('dialog svg')).toHaveAttribute('aria-valuemax','6')
    await check('all')
    await button(page,'Закрыть').click()
    await page.getByLabel('Повторы · Отжимания').press('End')
    await button(page,'Добавить 50').dblclick()
    await expect(card(page)).toContainText('Сегодня 70')
    await expect(card(page).locator('.track div')).toHaveJSProperty('offsetWidth',await card(page).locator('.track').evaluate(n=>n.offsetWidth))
    await expect(page.locator('article').last()).toContainText('Сегодня 8')
    await check('over')
    await button(page,'Подходы · Отжимания').click()
    await button(page,'Подход 1 · 12 повт.').click()
    await check('edit')
    await button(page,'+5').click()
    await button(page,'Сохранить').click()
    await expect(card(page)).toContainText('Сегодня 75')
    await button(page,'Подход 1 · 17 повт.').click()
    await button(page,'Удалить').click()
    await expect(card(page)).toContainText('Сегодня 58')
    await button(page,'Восстановить · 17 повт.').click()
    await expect(card(page)).toContainText('Сегодня 75')
  })
}

test('Локальная история, прошлый ориентир, конфликт и перезапуск',async({page,context})=>{
  await open(page,true)
  await button(page,'График · Приседания').click()
  await expect(page.getByText('Пока нет подходов')).toBeVisible()
  await button(page,'Закрыть').click()
  await expect(button(page,'Следующий день')).toBeDisabled()
  await page.getByLabel('Дата просмотра').fill('2026-12-04')
  await card(page).getByText('Добавить 20').dblclick()
  await expect(card(page)).toContainText('За день 20')
  await page.getByLabel('Повторы · Отжимания').press('ArrowRight')
  await button(page,'Добавить 21').click()
  await expect(card(page)).toContainText('За день 41')
  await page.reload()
  await expect(card(page)).toContainText('Макс. прошлой недели · 41')
  await card(page).getByText('Добавить 20').click()
  await expect(card(page)).toContainText('Сегодня 20')
  await button(page,'Подходы · Отжимания').click()
  await button(page,'Подход 1 · 20 повт.').click()
  await page.getByLabel('Количество повторений').fill('37')
  const other=await context.newPage()
  await open(other)
  await card(other).getByText('Добавить 20').click()
  await expect(card(other)).toContainText('Сегодня 40')
  await button(page,'Сохранить').click()
  await expect(page.getByRole('alert')).toContainText('другой вкладке')
  await expect(page.getByLabel('Количество повторений')).toHaveValue('37')
  await page.reload()
  await expect(card(page)).toContainText('Сегодня 40')
})

test('Пять лет ежедневных записей без роста числа элементов графика',async({page})=>{
  await page.setViewportSize({width:320,height:720})
  await open(page,true)
  await openData(page)
  const download=page.waitForEvent('download')
  await button(page,'Скачать копию').click()
  const file=await (await download).createReadStream()
  const chunks:Buffer[]=[]
  for await(const chunk of file)chunks.push(chunk)
  const data=JSON.parse(Buffer.concat(chunks).toString())
  data.workouts.home=Array.from({length:1826},(_,i)=>({
    id:'abcde123-0000-4000-8000-'+String(i).padStart(12,'0'),
    date:new Date(Date.UTC(2026,11,10-i)).toISOString().slice(0,10),exercise:'pushups',reps:1+i%31,
  }))
  await page.locator('input[type=file]').setInputFiles({
    name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data)),
  })
  await page.getByText('Заменить данные').click()
  await button(page,'График · Отжимания').click()
  const scale=page.getByLabel('Масштаб по датам')
  const svg=page.locator('dialog svg')
  for(const days of [14,30,90,365,1826]){
    await scale.press('ArrowRight')
    await expect(svg).toHaveAttribute('aria-valuemax',String(days))
    await expect(scale).toHaveAttribute('aria-valuetext',days===1826?'Вся история':days+' дней')
  }
  if(process.env.TECH_SHOTS){
    await page.setViewportSize({width:390,height:844})
    await page.screenshot({path:process.env.TECH_SHOTS+'/chart.png'})
    await page.setViewportSize({width:320,height:720})
  }
  await expect(svg).toHaveAttribute('aria-valuemax','1826')
  expect(await svg.locator('*').count()).toBeLessThan(15)
  await svg.click({position:{x:50,y:70}})
  await expect(svg).not.toHaveAttribute('aria-valuenow','1826')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320)
})
