import { test, expect, type Page } from '@playwright/test'

test.use({timezoneId:'UTC'})
const at = (time:string) => new Date('2026-12-12T'+time+'Z')
async function setup(page:Page,width:number) {
  await page.setViewportSize({width,height:844})
  await page.clock.setFixedTime(at('09:00:00'))
  await page.goto('./')
  await page.getByRole('button',{name:'Данные',exact:true}).click()
  await page.getByText('Начать с чистого листа').click()
  await page.getByRole('navigation').getByText('Активность').click()
}
async function create(page:Page,title:string) {
  await page.getByLabel('Добавить дело').click()
  await page.getByRole('dialog').getByLabel('Название').fill(title)
  await page.getByRole('dialog').getByText('Сохранить').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
async function jump(page:Page,time:Date) {
  await page.clock.setFixedTime(time)
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
}

for(const width of [320,360,390,480]){
  test('Таймеры и уточнение · '+width,async({page})=>{
    await setup(page,width)
    const first = 'Подготовить презентацию'
    const second = 'Разобрать почту'
    await create(page,first)
    await create(page,second)
    const total = page.getByRole('region',{name:'Время дня'})
    await expect(total).toHaveCount(0)
    await page.getByRole('switch').click()
    await page.getByLabel('Сделать главным '+first).click()
    await expect(page.getByRole('region',{name:'Дело дня'})).toContainText(first)
    await page.getByRole('switch').click()
    const capture = async (name:string)=>{
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
      if(width===390 && process.env.TIMER_SHOTS) await page.screenshot({path:process.env.TIMER_SHOTS+'/'+name+'.png'})
    }
    await page.getByLabel('Запустить '+first).click()
    await expect(total).toContainText('0:00')
    await jump(page,at('09:12:40'))
    await expect(total).toContainText('12:40')
    await capture('active')
    await page.getByLabel('Запустить '+second).click()
    await expect(page.getByLabel('Пауза '+second)).toBeVisible()
    await jump(page,at('09:20:00'))
    await page.reload()
    await expect(total).toContainText('20:00')
    await expect(page.getByLabel('Пауза '+second)).toContainText('7:20')
    await expect(page.getByRole('progressbar')).toHaveAttribute('value','0')
    await capture('total')
    await jump(page,at('18:00:00'))
    await total.getByRole('button',{name:/Уточнить окончание/}).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy()
    await capture('review')
    await dialog.getByLabel(/Окончание по/).fill('2026-12-12T09:30')
    await dialog.getByText('Сохранить окончание').click()
    await expect(total).toContainText('30:00')
    await expect(page.getByLabel('Запустить '+second)).toContainText('17:20')
  })
}

test('Вчерашний таймер доступен офлайн после полуночи',async({page,context})=>{
  await setup(page,390)
  await create(page,'План')
  await page.evaluate(async()=>{await navigator.serviceWorker.ready})
  await jump(page,at('23:55:00'))
  await page.getByLabel('Запустить План').click()
  await expect(page.getByLabel('Пауза План')).toBeVisible()
  await context.setOffline(true)
  await jump(page,new Date('2026-12-13T00:02:00Z'))
  const total = page.getByRole('region',{name:'Время дня'})
  await expect(total.locator('strong')).toHaveText('2:00')
  await page.getByLabel('Остановить активный таймер').click()
  await expect(page.getByLabel('Остановить активный таймер')).toHaveCount(0)
  await page.reload()
  await expect(total.locator('strong')).toHaveText('2:00')
  await page.getByLabel('Предыдущий день').click()
  await expect(total.locator('strong')).toHaveText('5:00')
  await expect(page.getByLabel('Запустить План')).toHaveCount(0)
})
