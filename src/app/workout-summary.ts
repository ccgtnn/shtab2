import {homeTotal,summary,trainingDates,type Workouts} from '../modules/workouts'
import {bounds} from '../shared/daily'

function repetitions(data:Workouts,from:string,end:string){
  return {
    pushups:homeTotal(data,'pushups',from,end),
    squats:homeTotal(data,'squats',from,end),
  }
}

export function dailyWorkouts(data:Workouts,date:string){
  return {...repetitions(data,date,date),trained:trainingDates(data,date,date).length>0}
}

export function weeklyWorkouts(data:Workouts,end:string){
  const {start}=bounds(end,7)
  const {workouts,records}=summary(data,start,end)
  return {...repetitions(data,start,end),workouts,records}
}
