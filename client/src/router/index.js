import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import SixAxisView from '../views/SixAxisView.vue'
import VrHeadsetView from '../views/VrHeadsetView.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { title: '控制面板' } },
    { path: '/vr-headset', name: 'vr-headset', component: VrHeadsetView, meta: { title: 'VR头显控制' } },
    { path: '/six-axis', name: 'six-axis', component: SixAxisView, meta: { title: '六轴模拟器控制' } }
  ]
})
