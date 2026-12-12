import {expect,type Page} from '@playwright/test'

export async function checkDataStatus(page:Page,text='Сохранено на телефоне'){
  await openData(page)
  const panel=page.getByRole('dialog',{name:'Данные и копии'})
  await expect(panel.getByText(text,{exact:true})).toBeVisible()
  await panel.getByRole('button',{name:'Закрыть данные'}).click()
  await expect(panel).toHaveCount(0)
}

export async function openData(page:Page){
  await page.getByRole('button',{name:'Настройки',exact:true}).click()
  await page.getByRole('button',{name:'Данные и копии',exact:true}).click()
}
