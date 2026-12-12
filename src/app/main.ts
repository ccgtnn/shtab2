import OcdPage from './OcdPage.vue'
import MeditationPage from './MeditationPage.vue'
import MedicinePage from './MedicinePage.vue'
import StrengthPage from './StrengthPage.vue'
import StrengthHistory from './StrengthHistory.vue'
import {localDate} from '../shared/daily'
import {today} from './demo'
import WorkoutsPage from './WorkoutsPage.vue'
import BodySummary from './BodySummary.vue'
import WeightPage from './WeightPage.vue'
import WellbeingPage from './WellbeingPage.vue'
import SleepPage from './SleepPage.vue'
import GoalsPage from './GoalsPage.vue'
import {start} from "./history"
import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import OverviewPage from './OverviewPage.vue'
import HabitsPage from './HabitsPage.vue'
import HabitStatsPage from './HabitStatsPage.vue'
import HabitEditorPage from './HabitEditorPage.vue'
import HabitDisciplinePage from './HabitDisciplinePage.vue'
import './theme.css'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {path:'/',name:'today',component:OverviewPage},
    {path:'/activity',name:'activity',component:OverviewPage},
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
router.beforeEach(to=>{
  if(to.meta.strength){
    const value=localDate.safeParse(to.params.date)
    if(!value.success||value.data>today.value)return {name:"workouts"}
  }
})
void start().then(()=>createApp(App).use(router).mount('#app'))
