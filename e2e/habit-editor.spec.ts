import {readFile} from 'node:fs/promises'
import {expect, test, type Page} from '@playwright/test'

const day = '2026-12-10'
const nextDay = '2026-12-11'
const setDate = (page:Page, date = day) => page.clock.setFixedTime(new Date(date+'T12:00:00'))

async function openEmptyHabits(page:Page) {
  await setDate(page)
  await page.goto('./#/activity/habits')
  await page.getByRole('button', {name:'Настройки'}).click()
  await page.getByRole('button', {name:'Начать с чистого листа'}).click()
  await expect(page.getByRole('heading', {name:'Нет активных привычек'})).toBeVisible()
}

async function createHabit(page:Page, name:string) {
  await page.getByRole('link', {name:'Добавить привычку'}).click()
  await page.getByLabel('Название', {exact:true}).fill(name)
  await page.getByRole('button', {name:'Сохранить привычку'}).click()
  await expect(page.getByRole('region', {name,exact:true})).toBeVisible()
}

async function openEditor(page:Page, name:string) {
  const edit = page.getByRole('switch', {name:'Правка'})
  if (!(await edit.isChecked())) await edit.click()
  await page.getByRole('link', {name:`Редактировать привычку «${name}»`}).click()
  await expect(page.getByLabel('Название', {exact:true})).toHaveValue(name)
}

async function downloadSnapshot(page:Page) {
  await page.getByRole('button', {name:'Настройки'}).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', {name:'Скачать копию'}).click()
  const file = await download
  const snapshot = JSON.parse(await readFile(await file.path(), 'utf8'))
  await page.getByRole('button', {name:'Закрыть данные'}).click()
  return snapshot.habitData
}

for (const width of [320,360,390,480]) {
  test(`Первая привычка, отметка и отмена правки · ${width} px`, async ({page}) => {
    await page.setViewportSize({width,height:844})
    await openEmptyHabits(page)
    await page.getByRole('link', {name:'Добавить привычку'}).click()
    await page.getByLabel('Название', {exact:true}).fill('Черновик')
    await page.getByRole('link', {name:'Отмена',exact:true}).click()
    await expect(page.getByRole('heading', {name:'Нет активных привычек'})).toBeVisible()

    await page.getByRole('link', {name:'Добавить привычку'}).click()
    await page.getByLabel('Название', {exact:true}).fill('Прогулка')
    await page.getByRole('button', {name:'Дни недели'}).click()
    await page.getByRole('button', {name:'Чт',exact:true}).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.getByRole('button', {name:'Сохранить привычку'}).click()
    const habit = page.getByRole('region', {name:'Прогулка',exact:true})
    await habit.getByRole('button', {name:'Отметить',exact:true}).click()
    await expect(habit.getByRole('button', {name:'Отмечено',exact:true})).toBeVisible()
    await expect(page.getByText('Сохранено на телефоне')).toBeVisible()

    await openEditor(page, 'Прогулка')
    await page.getByLabel('Название', {exact:true}).fill('Отменённое имя')
    await page.getByRole('link', {name:'Отмена',exact:true}).click()
    await expect(habit).toBeVisible()
    await openEditor(page, 'Прогулка')
    await page.getByLabel('Название', {exact:true}).fill('Вечерняя прогулка')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.getByRole('button', {name:'Сохранить',exact:true}).click()
    await expect(page.getByRole('region', {name:'Вечерняя прогулка',exact:true})).toBeVisible()
    await page.reload()
    await expect(page.getByRole('region', {name:'Вечерняя прогулка',exact:true})
      .getByRole('button', {name:'Отмечено',exact:true})).toBeVisible()
  })
}

test('Расписание версионируется, замена и архив сохраняют UUID отметок', async ({page}) => {
  await openEmptyHabits(page)
  await createHabit(page, 'Зарядка')
  await page.getByRole('button', {name:'Отметить',exact:true}).click()
  await expect(page.getByText('Сохранено на телефоне')).toBeVisible()

  await openEditor(page, 'Зарядка')
  await page.getByRole('button', {name:'Интервал',exact:true}).click()
  await page.getByRole('button', {name:'3 дня',exact:true}).click()
  await page.getByLabel('Расписание с').fill(nextDay)
  await page.getByText('Дополнительные параметры', {exact:true}).click()
  await page.getByLabel('Цвет').selectOption('#85e1c9')
  await page.getByLabel('Иконка').selectOption('repeat')
  await page.getByRole('button', {name:'Добавить паузу'}).click()
  await page.getByLabel('Начало паузы').fill('2026-12-14')
  await page.getByLabel('Возобновление').fill('2026-12-16')
  await page.getByRole('button', {name:'Сохранить',exact:true}).click()
  const initial = await downloadSnapshot(page)
  const [previous] = initial.habits
  expect(previous.scheduleVersions).toEqual([
    {effectiveFrom:day,schedule:{kind:'daily'}},
    {effectiveFrom:nextDay,schedule:{kind:'interval',every:3},pauses:[{from:'2026-12-14',until:'2026-12-16'}]},
  ])
  expect(previous).toMatchObject({color:'#85e1c9',iconId:'repeat'})
  expect(initial.marks).toEqual([{habitId:previous.id,date:day,value:true}])

  await openEditor(page, 'Зарядка')
  await page.getByRole('button', {name:'Шкала 1–10'}).click()
  await page.getByText('Дополнительные параметры', {exact:true}).click()
  await page.getByLabel('Направление').selectOption('harmful')
  await expect(page.getByLabel('Замена с')).toHaveValue(nextDay)
  await page.getByRole('button', {name:'Заменить привычку'}).click()
  await expect(page.getByText(/Начнётся/)).toBeVisible()

  await setDate(page,nextDay)
  await page.reload()
  await page.getByRole('button', {name:'Оценить',exact:true}).click()
  await page.getByRole('spinbutton').fill('7')
  await page.getByRole('dialog').getByRole('button', {name:'Сохранить',exact:true}).click()
  await expect(page.getByText('Сохранено на телефоне')).toBeVisible()
  await openEditor(page, 'Зарядка')
  await page.getByText('Архивирование', {exact:true}).click()
  const archiveDate = '2026-12-12'
  await expect(page.getByLabel('Архивировать с')).toHaveValue(archiveDate)
  await page.getByRole('button', {name:'Архивировать',exact:true}).click()
  await expect(page.getByText(/Архив с 12 дек/)).toBeVisible()

  await setDate(page,archiveDate)
  await page.reload()
  await expect(page.getByRole('heading', {name:'Нет активных привычек'})).toBeVisible()
  const final = await downloadSnapshot(page)
  const [archived,replacement] = final.habits
  expect(archived).toMatchObject({id:previous.id,archivedOn:nextDay,markType:'check',direction:'helpful'})
  expect(replacement).toMatchObject({startsOn:nextDay,archivedOn:archiveDate,markType:'rating',direction:'harmful'})
  expect(replacement.id).not.toBe(previous.id)
  expect(final.marks).toEqual([{habitId:previous.id,date:day,value:true},{habitId:replacement.id,date:nextDay,value:7}])
})

test('Открытая форма второй вкладки не перезаписывает свежую правку', async ({page,context}) => {
  await openEmptyHabits(page)
  await createHabit(page,'Прогулка')
  const other = await context.newPage()
  await setDate(other)
  await other.goto('./#/activity/habits')
  await openEditor(other,'Прогулка')
  await other.getByLabel('Название', {exact:true}).fill('Устаревшее имя')
  await openEditor(page,'Прогулка')
  await page.getByLabel('Название', {exact:true}).fill('Свежее имя')
  await page.getByRole('button', {name:'Сохранить',exact:true}).click()
  await expect(page.getByRole('region', {name:'Свежее имя',exact:true})).toBeVisible()
  await other.getByRole('button', {name:'Сохранить',exact:true}).click()
  await expect(other.getByRole('alert')).toContainText('изменились в другой вкладке')
  await expect(other.getByLabel('Название', {exact:true})).toHaveValue('Устаревшее имя')
  await other.getByRole('link', {name:'Отмена',exact:true}).click()
  await other.reload()
  await expect(other.getByRole('region', {name:'Свежее имя',exact:true})).toBeVisible()
})

test('Создание и отметка в демо не переходят в локальную базу', async ({page}) => {
  await setDate(page)
  await page.goto('./#/activity/habits')
  await createHabit(page,'Демо-привычка')
  const habit = page.getByRole('region', {name:'Демо-привычка',exact:true})
  await habit.getByRole('button', {name:'Отметить',exact:true}).click()
  await expect(habit.getByRole('button', {name:'Отмечено',exact:true})).toBeVisible()
  await page.getByRole('button', {name:'Настройки'}).click()
  await page.getByRole('button', {name:'Начать с чистого листа'}).click()
  await expect(page.getByRole('heading', {name:'Нет активных привычек'})).toBeVisible()
  await expect(habit).toHaveCount(0)
})

for (const width of [320,360,390,480]) {
  test(`Повторная замена показывает последний день привычки · ${width} px`, async ({page}) => {
    await page.setViewportSize({width,height:844})
    await openEmptyHabits(page)
    await setDate(page,nextDay)
    await page.reload()
    await createHabit(page,'A')

    await openEditor(page,'A')
    await page.getByLabel('Название', {exact:true}).fill('B')
    await page.getByRole('button', {name:'Шкала 1–10'}).click()
    await page.getByLabel('Замена с').fill('2026-12-15')
    await expect(page.getByText(/Новая привычка действует по/)).toHaveCount(0)
    await page.getByRole('button', {name:'Заменить привычку'}).click()
    const b = page.getByRole('region', {name:'B',exact:true})
    await expect(b).toBeVisible()

    await openEditor(page,'A')
    await page.getByLabel('Название', {exact:true}).fill('C')
    await page.getByRole('button', {name:'Шкала 1–10'}).click()
    await page.getByLabel('Замена с').fill('2026-12-12')
    const notice = page.getByText(/Новая привычка действует по/)
    await expect(notice).toContainText('14 дек.')
    await expect(notice.locator('time')).toHaveAttribute('datetime','2026-12-14')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.getByRole('button', {name:'Заменить привычку'}).click()
    const c = page.getByRole('region', {name:'C',exact:true})
    await expect(c.getByText(/Архив с 15 дек/)).toBeVisible()
    await setDate(page,'2026-12-15')
    await page.reload()
    await expect(c).toHaveCount(0)
    await expect(b.getByRole('button', {name:'Оценить'})).toBeVisible()
  })
}

test('двойное нажатие снимает отметку до завершения первой записи',async({page})=>{
  await openEmptyHabits(page)
  await createHabit(page,'Первая')
  await createHabit(page,'Вторая')
  const first=page.getByRole('region',{name:'Первая',exact:true})
  const second=page.getByRole('region',{name:'Вторая',exact:true})
  await first.getByRole('button',{name:'Отметить',exact:true}).evaluate(button=>{
    if(!(button instanceof HTMLButtonElement))throw Error('Ожидалась кнопка отметки')
    button.click()
    button.click()
  })
  await second.getByRole('button',{name:'Отметить',exact:true}).click()
  await expect(second.getByRole('button',{name:'Отмечено',exact:true})).toBeVisible()
  await page.reload()
  await expect(first.getByRole('button',{name:'Отметить',exact:true})).toBeVisible()
  await expect(second.getByRole('button',{name:'Отмечено',exact:true})).toBeVisible()
})
