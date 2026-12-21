// Probe what the trained network alone can distinguish from visible inputs.
import {features} from '../src/ai/model.ts'
import {observe} from '../src/ai/simulator.ts'
import {plan} from '../src/ai/tactics.ts'
import {startScenario} from '../src/lab/strategyCases.ts'
import {isDeepStrictEqual} from 'node:util'

const pairs=[
  ['windfury',{target:10}, {allies:[[5,3,{windfury:true}],[1,3]]},
    {allies:[[5,3],[1,3,{windfury:true}]]}],
  ['spell power',{mana:2,target:4,hand:[41]},
    {allies:[[0,3,{spellPower:1}]]},{allies:[[0,3]]}],
  ['spell effect',{mana:2,target:3},{hand:[41]},{hand:[117]}],
  ['ready attacker',{target:5},{allies:[[5,3]]},{allies:[[5,3,{skipAttack:true}]]}]
]
for(const [name,base,a,b] of pairs){
  const views=[a,b].map(side=>observe(startScenario({...base,...side})))
  const [x,y]=views.map(view=>features(view,'ice'))
  console.log(name,{sameInputs:isDeepStrictEqual(x,y),lethal:views.map(view=>plan(view,96).lethal)})
}
