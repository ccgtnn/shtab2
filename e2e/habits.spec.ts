import { expect, test } from '@playwright/test'

for (const width of [320, 360, 390, 480]) {
  test(`Привычки · ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.clock.setFixedTime(new Date('2026-12-10T12:00:00'))
    await page.goto('./#/activity')
    await page.getByRole('link', { name: 'Привычки', exact: true }).click()
    const card = page.getByRole('region', { name: 'Дисциплина', exact: true })
    await expect(card).toBeVisible()
    await expect(page.getByRole('navigation').getByRole('link', {name:'Активность'})).toHaveAttribute('aria-current','page')
    await expect(card.getByRole('listitem')).toHaveCount(7)
    const reading = page.getByRole('region', { name: 'Чтение', exact: true })
    const mark = reading.getByRole('button', { name: 'Отметить', exact: true })
    const before = await card.locator('output').textContent()
    await mark.click()
    await expect(reading.getByRole('button', { name: 'Отмечено', exact: true })).toBeVisible()
    await page.getByRole('region', {name:'Английский',exact:true}).getByRole('button', {name:'Отметить',exact:true}).click()
    await expect(card.locator('output')).not.toHaveText(before!)
    await card.getByRole('button', { name: '30 дней' }).click()
    await expect(card.getByRole('listitem')).toHaveCount(30)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await card.getByRole('button', { name: 'График дисциплины' }).click()
    const graph = page.getByRole('dialog', { name: 'Дисциплина' })
    await expect(graph).toContainText('Баллы по дням · 30 дней')
    await graph.getByRole('button', { name: 'Закрыть' }).click()
    await card.getByRole('link', { name: /Расчёт баллов/ }).click()
    await expect(page.getByRole('heading', { name: 'Как считаются баллы' })).toBeVisible()
    await page.getByRole('link', { name: /‹.*Привычки/ }).click()
    await expect(reading.getByRole('button', { name: 'Отмечено', exact: true })).toBeVisible()
  })
}

test('Отметки сохранённых привычек пересчитываются и переживают перезапуск', async ({page}) => {
  const date = '2026-12-10'
  await page.clock.setFixedTime(new Date(date + 'T12:00:00'))
  await page.goto('./#/activity/habits')
  await page.getByRole('button', {name:'Настройки'}).click()
  const habits = [
    {id:'da5f02e9-9027-45a8-a86b-70f6d3087901', name:'Чтение', markType:'check', direction:'helpful'},
    {id:'da5f02e9-9027-45a8-a86b-70f6d3087903', name:'Концентрация', markType:'rating', direction:'helpful'},
    {id:'da5f02e9-9027-45a8-a86b-70f6d3087904', name:'Пример вредной привычки', markType:'check', direction:'harmful'},
  ].map(habit => ({
    ...habit, startsOn:date, archivedOn:null, scheduleVersions:[{effectiveFrom:date,schedule:{kind:'daily'}}],
    color:'#c0a3ff', iconId:'check',
  }))
  const backup = {app:'shtab2',schemaVersion:3,days:{},trackingFrom:date,habitData:{habits,marks:[]}}
  await page.locator('input[type=file]').setInputFiles({
    name:'example.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', {name:'Заменить данные'}).click()
  const region = (name:string) => page.getByRole('region', {name,exact:true})
  const score = region('Дисциплина').locator('output')
  await expect(score).toHaveText('50 / 100')
  await region('Чтение').getByRole('button', {name:'Отметить',exact:true}).click()
  await region('Концентрация').getByRole('button', {name:'Оценить'}).click()
  const dialog = page.getByRole('dialog', {name:'Концентрация'})
  await dialog.getByRole('spinbutton').fill('8')
  await dialog.getByRole('button', {name:'Сохранить'}).click()
  await expect(score).toHaveText('55 / 100')
  await region('Пример вредной привычки').getByRole('button', {name:'Отметить',exact:true}).click()
  await expect(score).toHaveText('52 / 100')
  await page.getByText('Сохранено на телефоне').waitFor()
  await page.reload()
  await expect(score).toHaveText('52 / 100')
  await expect(region('Концентрация').getByRole('button', {name:'8 / 10'})).toBeVisible()
  await region('Пример вредной привычки').getByRole('button', {name:'Отмечено',exact:true}).click()
  await expect(score).toHaveText('55 / 100')
})
