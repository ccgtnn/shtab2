import { computed, shallowRef } from 'vue'
import { applyGoal, type Goal, type GoalAction } from '../modules/goals'
import { applyTimer, reconcileTimer, type TaskData, type Segment, type TimerCommand } from '../modules/tasks'
import { dateKey } from '../shared/calendar'
import { applyPlanEdit, type PlanEdit } from './plan-actions'
import { displayPlan } from './task-history'
import type { JournalContext } from './journal-context'
import { selected } from './calendar'

export function activityCommands(
  context: Pick<JournalContext, 'local' | 'localDate' | 'planBaseline' | 'commitActivity' | 'taskData' | 'localGoals' | 'localTimers'>,
  initialTasks: TaskData,
) {
  const { local, localDate, planBaseline, commitActivity, taskData, localGoals, localTimers } = context
  const demoGoals=shallowRef<Goal[]>([])
  const demoTimers=shallowRef<Segment[]>([])
  const demoTasks=shallowRef(initialTasks)
  const goals=computed(()=>local.value?localGoals.value:demoGoals.value)
  const timers=computed(()=>local.value?localTimers.value:demoTimers.value)
  const activeTasks=computed(()=>local.value?taskData.value:demoTasks.value)
  const plan=computed(()=>displayPlan(activeTasks.value,selected.value))
  async function commitPlan(edit:PlanEdit | TimerCommand, baseline=planBaseline()){
    const conflict='План изменился в другой вкладке. Закройте форму и откройте её заново.'
    if(baseline.isLocal!==local.value || baseline.version!==planBaseline().version)throw Error(conflict)
    const stamp=Date.now()
    const now=dateKey(new Date(stamp))
    function change(data:TaskData, log:Segment[]){
      if(edit.kind==='start'||edit.kind==='stop'){
        return {taskData:data,timers:applyTimer(data,log,edit,stamp)}
      }
      const updated=applyPlanEdit(data,edit,now)
      return {taskData:updated,timers:reconcileTimer(updated,log,stamp)}
    }
    if(!local.value){
      const result=change(demoTasks.value,demoTimers.value)
      demoTasks.value=result.taskData
      demoTimers.value=result.timers
      return
    }
    return commitActivity(snapshot=>change(snapshot.taskData,snapshot.timers),baseline,conflict)
  }

  async function commitGoal(action:GoalAction,baseline=planBaseline()){
    const conflict='Данные изменились в другой вкладке. Откройте цель заново.'
    if(baseline.isLocal!==local.value || baseline.version!==planBaseline().version)throw Error(conflict)
    const now=localDate()
    if(!local.value){
      demoGoals.value=applyGoal(demoGoals.value,action,now)
      return
    }
    return commitActivity(snapshot=>({goals:applyGoal(snapshot.goals,action,now)}),baseline,conflict)
  }

  return { goals, timers, activeTasks, plan, commitPlan, commitGoal }
}
