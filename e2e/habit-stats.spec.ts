import {expect, test, type Page} from '@playwright/test'

const date = '2026-12-10'
const ids = [
  '13dce1c0-1011-4000-8000-000000000001',
  '13dce1c0-1011-4000-8000-000000000002',
]
const habitNames = ['Тестовое чтение','Тестовая концентрация']
const snapshot = {
  app:'shtab2',schemaVersion:3,trackingFrom:'2026-12-07',days:{},
  habitData:{
    habits:habitNames.map((name,index)=>({
      id:ids[index],name,markType:index===0?'check':'rating',direction:'helpful',
      startsOn:'2026-10-01',archivedOn:null,scheduleVersions:[{effectiveFrom:'2026-10-01',schedule:{kind:'daily'}}],
      color:'#c5b7ff',iconId:'check',
    })),
    marks:[
      {habitId:ids[1],date:'2026-11-20',value:6},
      {habitId:ids[1],date:'2026-12-04',value:5},
      {habitId:ids[1],date:'2026-12-07',value:10},
      {habitId:ids[1],date:'2026-12-09',value:3},
    ],
  },
}

async function restoreHabits(page:Page) {
  await page.clock.setFixedTime(new Date(date+'T12:00:00'))
  await page.goto('./#/activity/habits')
  await page.getByRole('button',{name:'Настройки'}).click()
  await page.locator('input[type=file]').setInputFiles({
    name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(snapshot)),
  })
  await page.getByRole('button',{name:'Заменить данные'}).click()
  await expect(page.getByRole('region',{name:habitNames[0],exact:true})).toBeVisible()
}

async function openStats(page:Page,index:number) {
  await page.getByRole('link',{name:`Статистика · ${habitNames[index]}`,exact:true}).click()
  await expect(page).toHaveURL(new RegExp('/'+ids[index]+'/stats'))
  await expect(page.getByRole('heading',{name:habitNames[index],exact:true})).toBeVisible()
}
const counts = (page:Page) => page.getByRole('region',{name:'Дни с записью'}).locator('dd')
const dayCell = (page:Page,key:string) => page.locator(`button[data-date="${key}"]`)
const back = (page:Page) => page.getByRole('link',{name:/‹.*Привычки/}).click()

for (const width of [320,360,390,480]) {
  test(`Статистика двух UUID и возврат к списку · ${width} px`,async ({page})=>{
    await page.setViewportSize({width,height:844})
    await restoreHabits(page)
    await openStats(page,1)
    await expect(counts(page)).toHaveText(['3','4','Нет отметки'])
    await expect(page.getByRole('row')).toHaveCount(7)
    await expect(page.getByRole('cell')).toHaveCount(84)
    await expect(dayCell(page,'2026-12-11')).toHaveCount(0)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    await dayCell(page,'2026-12-04').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Оценка 5 / 10')
    await expect(dialog.getByRole('button',{name:'Изменить'})).toHaveCount(0)
    await dialog.getByRole('button',{name:'Закрыть'}).click()

    await back(page)
    await openStats(page,0)
    await expect(counts(page)).toHaveText(['0','0','Нет отметки'])
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    await back(page)
    await expect(page.getByRole('region',{name:habitNames[1],exact:true})).toBeVisible()
  })
}

test('Правка текущей недели сохраняет явный пропуск, оценку и пересчитывает дисциплину',async ({page})=>{
  await restoreHabits(page)
  await openStats(page,0)
  const dialog = page.getByRole('dialog')
  async function edit(key:string) {
    await dayCell(page,key).click()
    await dialog.getByRole('button',{name:'Изменить'}).click()
  }
  async function close() {
    await dialog.getByRole('button',{name:'Закрыть'}).click()
  }
  await edit('2026-12-07')
  await dialog.getByRole('button',{name:'Выполнено',exact:true}).click()
  await close()
  await edit('2026-12-08')
  await dialog.getByRole('button',{name:'Пропуск',exact:true}).click()
  await close()
  await expect(counts(page)).toHaveText(['2','2','Нет отметки'])
  await edit(date)
  await dialog.getByRole('button',{name:'Выполнено',exact:true}).click()
  await close()
  await back(page)

  const score = page.getByRole('region',{name:'Дисциплина',exact:true}).locator('output')
  const initialScore = await score.textContent()
  await openStats(page,1)
  await edit(date)
  await dialog.getByRole('spinbutton').fill('9')
  await dialog.getByRole('button',{name:'Сохранить'}).click()
  await expect(dialog).toContainText('Оценка 9 / 10')
  await close()
  await expect(counts(page)).toHaveText(['4','5','Оценка 9 / 10'])
  await back(page)
  await expect(score).not.toHaveText(initialScore!)
  await openStats(page,1)
  await page.reload()
  await expect(counts(page)).toHaveText(['4','5','Оценка 9 / 10'])
  await edit(date)
  await expect(dialog.getByRole('spinbutton')).toHaveValue('9')
  await dialog.getByRole('spinbutton').fill('8')
  await dialog.getByRole('button',{name:'Сохранить'}).click()
  await expect(counts(page)).toHaveText(['4','5','Оценка 8 / 10'])
  await close()
  await edit(date)
  await dialog.getByRole('button',{name:'Очистить'}).click()
  await close()
  await expect(counts(page)).toHaveText(['3','4','Нет отметки'])
  await back(page)
  await expect(score).toHaveText(initialScore!)
})
