import {openData} from './data-status'
import {test, expect} from '@playwright/test'

for(const width of [320,360,390,480]){
  test(`Сентябрь, навигация и карта отметок · ${width}`,async({page})=>{
    await page.clock.setFixedTime(new Date('2026-09-30T12:00:00'))
    await page.setViewportSize({width,height:844})
    await page.goto('./#/activity/habits')
    const top=page.locator('.habits-top')
    await expect(top).toBeVisible()
    expect(await top.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
    await page.locator('a[href$="/stats"]').first().click()
    const cells=page.locator('button.heatmap-cell')
    await expect(cells.first()).toBeVisible()
    expect(await cells.evaluateAll(list=>list.every(el=>el.getBoundingClientRect().height>=24))).toBe(true)
    await page.locator('nav .body').click()
    const active=page.locator('nav a[aria-current]')
    await expect(active).toHaveText('Тело')
    const color=await active.evaluate(el=>getComputedStyle(el).backgroundColor)
    for(const label of ['Лекарства','Медитация']){
      await page.getByRole('link',{name:label,exact:true}).first().click()
      await expect(page.locator('.tabs [aria-current]')).toHaveText(label)
      await expect(active).toHaveCSS('background-color',color)
      await expect(page.locator('header input[type=date]')).toHaveValue('2026-09-30')
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    }
  })
}

test('Выбор даты учитывает границы экрана и сохраняется между разделами',async({page})=>{
  await page.goto('./#/body/medicine')
  const input=page.getByLabel('Дата просмотра')
  await input.fill('0001-04-01')
  await expect(page.getByRole('button',{name:'Предыдущий день'})).toBeDisabled()
  await input.fill('2025-09-30')
  await page.getByRole('button',{name:'Следующий день'}).click()
  await page.getByRole('link',{name:'Медитация',exact:true}).click()
  await expect(page.locator('.tabs [aria-current]')).toHaveText('Медитация')
  await expect(input).toHaveValue('2025-10-01')
  await input.fill('')
  await expect(input).toHaveValue('2025-10-01')
})

test('Копии при уменьшении высоты окна сохраняют пароль и доступ к закрытию',async({page})=>{
  await page.setViewportSize({width:320,height:640})
  await page.goto('./')
  await openData(page)
  const dialog=page.getByRole('dialog',{name:'Данные и копии'})
  const password=dialog.getByLabel('Пароль копии')
  await password.fill('example')
  await page.setViewportSize({width:320,height:310})
  await dialog.locator('input[type=file]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')})
  await expect(dialog.getByRole('status')).toContainText('Файл не принят')
  await dialog.evaluate(el=>{el.scrollTop=el.scrollHeight})
  await expect(dialog.getByRole('button',{name:'Закрыть данные'})).toBeInViewport({ratio:1})
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
  await expect(password).toHaveValue('example')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('Двойная отправка быстрого дела создаёт одну запись',async({page})=>{
  await page.goto('./')
  await page.getByText('+ Дело',{exact:true}).click()
  const dialog=page.getByRole('dialog')
  await dialog.getByLabel('Название').fill('Проверить заказ')
  await dialog.locator('form').evaluate((form:HTMLFormElement)=>{form.requestSubmit();form.requestSubmit()})
  await expect(dialog).toHaveCount(0)
  await page.locator('nav .activity').click()
  await expect(page.getByText('Проверить заказ',{exact:true})).toHaveCount(1)
})
