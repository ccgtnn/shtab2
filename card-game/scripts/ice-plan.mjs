// The repeat keeps the opponent rotation, but shares no deals or cached models.
export function icePlan(repeat){
  const shift=repeat?300000:0
  return {
    train:52100001+shift,curve:52200001+shift,confirm:52300001+shift,
    folder:repeat?'ice-repeat':'ice'
  }
}
export const plan=icePlan(process.argv.includes('--repeat'))
