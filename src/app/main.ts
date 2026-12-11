import {start} from "./history"
import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import OverviewPage from './OverviewPage.vue'
import DisciplineDemo from './DisciplineDemo.vue'
import './theme.css'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {path:'/',name:'today',component:OverviewPage},
    {path:'/activity',name:'activity',component:OverviewPage},
    {path:'/body',name:'body',component:OverviewPage},
    {path:'/finance',name:'finance',component:OverviewPage},
    {path:'/discipline',name:'discipline',component:DisciplineDemo},
    {path:'/:pathMatch(.*)*',redirect:'/'}
  ],
  scrollBehavior: (_to,_from,saved) => saved ?? {top:0}
})
void start().then(()=>createApp(App).use(router).mount('#app'))
