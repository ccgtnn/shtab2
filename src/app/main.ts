import {routeFailed} from './chunks'
import {localDate} from '../shared/daily'
import { today } from './calendar'
import {start} from "./history"
import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import OverviewPage from './OverviewPage.vue'
import './theme.css'
const OcdPage=()=>import('./OcdPage.vue')
const MeditationPage=()=>import('./MeditationPage.vue')
const MedicinePage=()=>import('./MedicinePage.vue')
const StrengthPage=()=>import('./StrengthPage.vue')
const StrengthHistory=()=>import('./StrengthHistory.vue')
const WorkoutsPage=()=>import('./WorkoutsPage.vue')
const BodySummary=()=>import('./BodySummary.vue')
const WeightPage=()=>import('./WeightPage.vue')
const WellbeingPage=()=>import('./WellbeingPage.vue')
const SleepPage=()=>import('./SleepPage.vue')
const GoalsPage=()=>import('./GoalsPage.vue')
const HabitsPage=()=>import('./HabitsPage.vue')
const HabitStatsPage=()=>import('./HabitStatsPage.vue')
const HabitEditorPage=()=>import('./HabitEditorPage.vue')
const HabitDisciplinePage=()=>import('./HabitDisciplinePage.vue')

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {path:'/',name:'today',component:OverviewPage},
    {path:'/activity',name:'activity',component:()=>import('./DayPlan.vue')},
    {path:'/activity/goals/:id?',name:'goals',component:GoalsPage},
    {path:'/activity/habits',name:'habits',component:HabitsPage},
    {path:'/activity/habits/discipline',name:'habit-discipline',component:HabitDisciplinePage},
    {path:'/activity/habits/:id/stats',name:'habit-stats',component:HabitStatsPage},
    {path:'/activity/habits/new',name:'habit-new',component:HabitEditorPage,meta:{habitEditor:true}},
    {path:'/activity/habits/:id/edit',name:'habit-edit',component:HabitEditorPage,meta:{habitEditor:true}},
    {path:'/body/workouts/session/:date',name:'session',component:StrengthPage,props:true,meta:{strength:true,session:true}},
    {path:'/body/workouts/history/:date',name:'strength-history',component:StrengthHistory,props:true,meta:{strength:true}},
    {path:'/body/ocd',name:'ocd',component:OcdPage},
    {path:'/body/meditation',name:'meditation',component:MeditationPage},
    {path:'/body/medicine',name:'medicine',component:MedicinePage},
    {path:'/body/workouts',name:'workouts',component:WorkoutsPage},
    {path:'/body/weight',name:'weight',component:WeightPage},
    {path:'/body/wellbeing',name:'wellbeing',component:WellbeingPage},
    {path:'/body/sleep',name:'sleep',component:SleepPage},
    {path:'/body',name:'body',component:BodySummary},
    {path:'/finance',name:'finance',component:OverviewPage},
    {path:'/discipline',redirect:'/activity/habits/discipline'},
    {path:'/:pathMatch(.*)*',redirect:'/'}
  ],
  scrollBehavior: (_to,_from,saved) => saved ?? {top:0}
})
router.onError(()=>{routeFailed.value=true})
router.afterEach((_to,_from,failure)=>{if(!failure)routeFailed.value=false})
router.beforeEach(to=>{
  if(to.meta.strength){
    const value=localDate.safeParse(to.params.date)
    if(!value.success||value.data>today.value)return {name:"workouts"}
  }
})
void start().then(()=>createApp(App).use(router).mount('#app'))
