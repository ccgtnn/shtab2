import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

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

const readingId = 'da5f02e9-9027-45a8-a86b-70f6d3087901'
const ratingId = 'da5f02e9-9027-45a8-a86b-70f6d3087903'

async function restoreHabits(page:Page, date:string) {
  await page.getByRole('button', {name:'Настройки'}).click()
  const habits = [
    {id:readingId, name:'Чтение', markType:'check', direction:'helpful'},
    {id:ratingId, name:'Концентрация', markType:'rating', direction:'helpful'},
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
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Сохранено на телефоне')).toBeVisible()
}

test('Отметки сохранённых привычек пересчитываются и переживают перезапуск', async ({page}) => {
  const date = '2026-12-10'
  await page.clock.setFixedTime(new Date(date + 'T12:00:00'))
  await page.goto('./#/activity/habits')
  await restoreHabits(page, date)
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

test('Правка показывает карандаш, статистика доступна в обоих режимах', async ({page}) => {
  await page.goto('./#/activity/habits')
  const edit = page.getByRole('switch', {name:'Правка'})
  const reading = page.getByRole('region', {name:'Чтение',exact:true})
  const checkAvailableActions = async () => {
    await expect(reading.getByRole('link', {name:'Статистика · Чтение'})).toBeVisible()
    await expect(page.getByRole('button', {name:'График дисциплины'})).toBeVisible()
    await expect(reading.getByRole('button', {name:'Отметить',exact:true})).toBeVisible()
  }
  const pencil = reading.getByRole('link', {name:'Редактировать привычку «Чтение»'})
  await expect(edit).not.toBeChecked()
  await expect(pencil).toHaveCount(0)
  await checkAvailableActions()
  await edit.click()
  await expect(edit).toBeChecked()
  await expect(pencil).toBeVisible()
  await checkAvailableActions()
  await edit.press('Space')
  await expect(edit).not.toBeChecked()
})

test.describe('Смена локальных суток раньше тика обновления', () => {
  test.use({timezoneId:'Europe/Moscow'})

  const oldDate = '2026-12-10'
  const newDate = '2026-12-11'

  for (const action of ['галочка', 'открытая оценка'] as const) {
    test(action, async ({page}) => {
      await page.clock.install({time:new Date(oldDate + 'T23:58:00+03:00')})
      await page.clock.pauseAt(new Date(oldDate + 'T23:59:55+03:00'))
      await page.goto('./#/activity/habits')
      await restoreHabits(page, oldDate)
      const headerDate = page.locator('.habits-header time')
      const reading = page.getByRole('region', {name:'Чтение',exact:true})
      const concentration = page.getByRole('region', {name:'Концентрация',exact:true})
      const mark = reading.getByRole('button', {name:'Отметить',exact:true})
      const rate = concentration.getByRole('button', {name:'Оценить'})
      const dialog = page.getByRole('dialog', {name:'Концентрация'})
      if (action === 'открытая оценка') {
        await rate.click()
        await dialog.getByRole('spinbutton').fill('8')
      }

      await page.clock.fastForward(10_000)
      await expect(headerDate).toHaveAttribute('datetime', oldDate)
      if (action === 'галочка') await mark.click()
      else await dialog.getByRole('button', {name:'Сохранить'}).click()
      await expect(page.getByRole('alert')).toContainText('Наступил новый день')
      await expect(headerDate).toHaveAttribute('datetime', newDate)
      await expect(dialog).not.toBeVisible()
      await expect(mark).toBeVisible()
      await expect(rate).toBeVisible()

      if (action === 'галочка') {
        await mark.click()
        await expect(reading.getByRole('button', {name:'Отмечено',exact:true})).toBeVisible()
      } else {
        await rate.click()
        await expect(dialog.getByRole('spinbutton')).toHaveValue('1')
        await dialog.getByRole('spinbutton').fill('9')
        await dialog.getByRole('button', {name:'Сохранить'}).click()
      }

      await expect(page.getByText('Сохранено на телефоне')).toBeVisible()
      await page.reload()
      await expect(headerDate).toHaveAttribute('datetime', newDate)
      await page.getByRole('button', {name:'Настройки'}).click()
      const downloadEvent = page.waitForEvent('download')
      await page.getByRole('button', {name:'Скачать копию'}).click()
      const downloaded = await downloadEvent
      const backup = JSON.parse(await readFile((await downloaded.path())!, 'utf8'))
      expect(backup.habitData.marks).toEqual([
        {habitId:action==='галочка' ? readingId : ratingId, date:newDate, value:action==='галочка' ? true : 9},
      ])
    })
  }
})
