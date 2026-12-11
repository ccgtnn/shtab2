import { test, expect } from '@playwright/test'
for(const width of [320,360,390,480]){
  test('Оболочка '+width, async({page})=>{
    await page.setViewportSize({width,height:740})
    await page.goto('./')
    const nav=page.getByRole('navigation')
    for(const label of ['Сегодня','Активность','Тело','Финансы']){
      await nav.getByText(label,{exact:true}).click()
      await expect(nav.locator('[aria-current=page]')).toHaveText(label)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
      await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
      await expect.poll(()=>page.evaluate(()=>document.querySelector('main')!.getBoundingClientRect().bottom<=document.querySelector('nav')!.getBoundingClientRect().top+1)).toBeTruthy()
    }
    await page.goBack()
    await expect(nav.locator('[aria-current=page]')).toHaveText('Тело')
    await nav.getByText('Сегодня').click()
    await page.getByRole('button',{name:'+ Дело'}).click()
    await page.locator('dialog input').fill('Проверить пример')
    await page.getByRole('button',{name:'Сохранить'}).click()
    await nav.getByText('Активность').click()
    await expect(page.getByText('Проверить пример')).toBeVisible()
    await page.getByText('Расчёт дисциплины').click()
    await expect(page.locator('strong')).toHaveText('78 / 100')
    await page.goBack()
    await expect(page.getByText('Проверить пример')).toBeVisible()
  })
}

test('Даты, изменение кольца и отчёт',async({page})=>{
  await page.goto('./')
  await page.getByRole('button',{name:'Чтение'}).click()
  await expect(page.getByText('1/3',{exact:true})).toHaveCount(2)
  await page.getByLabel('Следующий день').click()
  await expect(page.getByText('+ Сон')).toHaveCount(0)
  await page.getByRole('button',{name:'Сегодня',exact:true}).click()
  await page.getByText('+ Трата').click()
  await page.getByLabel('Название').fill('Пример')
  await page.getByLabel('Сумма, ₽').fill('10,50')
  await page.getByText('Сохранить').click()
  await page.getByText('Итоги за 7 дней').click()
  await expect(page.getByText('870,50 ₽')).toBeVisible()
})
