// Keep the original commands reproducible while isolating each experiment.
export function icePlan(repeat,mammoths=false){
  if(repeat && mammoths)throw Error('Choose one experiment')
  const shift=mammoths?600000:repeat?300000:0
  return {
    train:52100001+shift,curve:52200001+shift,confirm:52300001+shift,
    path:mammoths?'mammoths':'ice',
    folder:mammoths?'mammoths':repeat?'ice-repeat':'ice'
  }
}
export const plan=icePlan(process.argv.includes('--repeat'),process.argv.includes('--mammoths'))
