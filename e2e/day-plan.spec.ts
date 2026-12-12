import { test, expect, type Page } from '@playwright/test'

async function start(page: Page, local = true) {
  await page.goto('./')
  if (local) {
    await page.getByRole('button', { name: 'Данные', exact: true }).click()
    await page.getByText('Начать с чистого листа').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await page.getByRole('navigation').getByText('Активность').click()
}

async function create(page: Page, name: string) {
  await page.getByRole('button', { name: 'Добавить дело' }).click()
  await page.getByRole('dialog').getByLabel('Название').fill(name)
  await page.getByRole('dialog').getByText('Сохранить').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('План, кольцо, отмена, перенос и перезапуск', async ({ page }) => {
  await start(page)
  await create(page, 'Прогулка')
  const task = page.getByRole('button', { name: 'Прогулка', exact: true })
  await task.click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('value','1')
  await page.getByRole('navigation').getByText('Сегодня').click()
  await expect(page.getByRole('link',{name:/дела/})).toContainText('1/1')
  await page.getByText('Итоги за 7 дней').click()
  await expect(page.getByText('Выполнено дел')).toContainText('1')
  await page.getByRole('button',{name:'Закрыть',exact:true}).click()
  await page.getByRole('navigation').getByText('Активность').click()
  await task.click()
  await expect(task).toHaveAttribute('aria-pressed','false')
  await page.getByRole('switch').click()
  await page.getByLabel('Редактировать Прогулка').click()
  await page.getByLabel('Название').fill('Парк')
  await page.getByRole('dialog').getByText('Завтра',{exact:true}).click()
  await page.getByRole('dialog').getByText('Сохранить').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('На эту дату дел пока нет')).toBeVisible()
  await page.getByLabel('Следующий день').click()
  await expect(page.getByRole('button',{name:'Парк',exact:true})).toBeDisabled()
  await page.getByRole('button',{name:'Сегодня',exact:true}).click()
  await expect(page.locator('.plan section').filter({hasText:'Парк'})).toContainText('Парк')
})

test('Замена главного, Куча и подтверждение архива', async ({ page }) => {
  await start(page)
  await create(page,'Первое')
  await create(page,'Второе')
  await page.getByRole('switch').click()
  for (const name of ['Первое','Второе']) {
    await page.getByLabel('Сделать главным ' + name).click()
    await expect(page.getByRole('region',{name:'Дело дня'})).toContainText(name)
    await expect(page.getByText(name,{exact:true})).toHaveCount(1)
  }
  await page.reload()
  await expect(page.getByRole('region',{name:'Дело дня'})).toContainText('Второе')
  await page.getByRole('switch').click()
  await page.getByLabel('Редактировать Первое').click()
  await page.getByText('Без даты').click()
  await page.getByRole('button',{name:'Сохранить',exact:true}).click()
  await page.getByLabel('Редактировать Второе').click()
  await page.getByText('В архив',{exact:true}).click()
  await page.getByText('Подтвердить архивирование').click()
  await expect(page.getByText('На эту дату дел пока нет')).toBeVisible()
})

test('Открытая правка не перезаписывает изменения другой вкладки', async ({page,context})=>{
  await start(page)
  await create(page,'Встреча')
  const other=await context.newPage()
  await other.goto('./#/activity')
  await other.getByRole('switch').click()
  await other.getByLabel('Редактировать Встреча').click()
  await other.getByLabel('Название').fill('Черновик')
  const task=page.getByRole('button',{name:'Встреча',exact:true})
  await task.click()
  await expect(task).toHaveAttribute('aria-pressed','true')
  await other.getByRole('button',{name:'Сохранить',exact:true}).click()
  await expect(other.getByRole('alert')).toContainText('другой вкладке')
  await other.reload()
  await expect(other.getByRole('button',{name:'Встреча',exact:true})).toHaveAttribute('aria-pressed','true')
})

for(const width of [320,360,390,480]){
  test('План и форма · '+width, async ({page})=>{
    await page.setViewportSize({width,height:844})
    await start(page,false)
    const long='Название'.repeat(14)
    await create(page,long)
    await page.getByRole('switch').click()
    await expect(page.getByText(long)).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    await page.getByLabel('Редактировать '+long).click()
    await page.setViewportSize({width,height:380})
    const form=page.getByRole('dialog')
    expect(await form.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy()
    await form.getByText('Отмена',{exact:true}).click()
    await page.getByLabel('Настройки').click()
    await page.getByText('Начать с чистого листа').click()
    await expect(page.getByText('На эту дату дел пока нет')).toBeVisible()
    await page.reload()
    await expect(page.getByText(long)).toHaveCount(0)
  })
}

test('Куча → сегодня → завтра → Куча после перезагрузки',async({page})=>{
  await start(page)
  await page.getByText('Куча (0)').click()
  await create(page,'Письмо')
  await page.getByLabel('На сегодня Письмо').click()
  await page.getByText('Куча пуста').waitFor()
  await page.getByText('К плану').click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('max','1')
  await page.getByRole('switch').click()
  for(const action of ['Завтра','Без даты']){
    await page.getByLabel('Редактировать Письмо').click()
    await page.getByRole('dialog').getByText(action,{exact:true}).click()
    await page.getByRole('dialog').getByText('Сохранить').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await page.getByText('Куча (1)').click()
  await page.reload()
  await expect(page.getByLabel('На сегодня Письмо')).toBeVisible()
  await expect(page.locator('[aria-pressed]')).toHaveCount(0)
})

for (const width of [320,360,390,480]) {
  test('Списки, правка и повторы · '+width, async ({page}) => {
    await page.setViewportSize({width,height:844})
    await page.clock.setFixedTime(new Date('2026-12-12T12:00:00'))
    await start(page)
    const dialog = page.getByRole('dialog')
    const capture = async (name:string) => {
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
      if(width===390 && process.env.PLAN_SHOTS) {
        await page.evaluate(()=>window.scrollTo(0,0))
        await page.screenshot({path:process.env.PLAN_SHOTS+'/'+name+'.png'})
      }
    }
    const form = async (title:string,date:string) => {
      await page.getByLabel('Добавить дело').click()
      await dialog.getByLabel('Название').fill(title)
      await dialog.getByLabel('Дата дела').fill(date)
    }
    const save = async () => {
      await dialog.getByText('Сохранить').click()
      await expect(dialog).toHaveCount(0)
    }
    await page.getByText('Куча (0)').click()
    await create(page,'Разобрать папку «Загрузки»')
    await create(page,'Проверить сроки подписок')
    await create(page,'Записаться на стрижку')
    await capture('pile')
    await page.getByText('К плану').click()
    await create(page,'Подготовить презентацию')
    await form('Ответить на письмо','2026-12-10')
    await save()
    await form('Купить билеты','2026-12-27')
    await save()
    await form('Забрать заказ','2026-12-26')
    await save()
    await form('Полить цветы','2026-12-13')
    await dialog.getByRole('combobox').selectOption('custom')
    await dialog.getByLabel('Интервал в днях').fill('3')
    await capture('repeat')
    await save()
    await expect(page.getByText('Купить билеты')).toHaveCount(0)
    await expect(page.getByText('Забрать заказ')).toHaveCount(1)
    await capture('plan')
    await page.getByRole('button',{name:'Ещё',exact:true}).click()
    await expect(page.getByText('Купить билеты')).toBeVisible()
    await page.getByRole('switch').click()
    await capture('edit')
    await page.getByLabel('Редактировать Полить цветы').first().click()
    await dialog.getByLabel('Дата дела').fill('2026-12-16')
    await dialog.getByText('Сохранить').click()
    await expect(dialog.getByRole('alert')).toContainText('уже есть')
    await dialog.getByText('Сегодня',{exact:true}).click()
    await save()
    await page.getByRole('switch').click()
    await expect(page.getByRole('region',{name:'Дела',exact:true})).toContainText('Полить цветы')
    await page.getByRole('button',{name:'Ответить на письмо',exact:true}).click()
    await expect(page.getByText('Незавершённые')).toHaveCount(0)
  })
}
