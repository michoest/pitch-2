import { createRouter, createWebHashHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import HomeView from '../views/HomeView.vue'
import SessionView from '../views/SessionView.vue'
import StatsView from '../views/StatsView.vue'
import SettingsView from '../views/SettingsView.vue'

const routes = [
  {
    path: '/',
    name: 'login',
    component: LoginView
  },
  {
    path: '/home',
    name: 'home',
    component: HomeView,
    meta: { requiresUser: true }
  },
  {
    path: '/session',
    name: 'session',
    component: SessionView,
    meta: { requiresUser: true }
  },
  {
    path: '/session/:id',
    name: 'session-resume',
    component: SessionView,
    meta: { requiresUser: true }
  },
  {
    path: '/stats',
    name: 'stats',
    component: StatsView,
    meta: { requiresUser: true }
  },
  {
    path: '/settings',
    name: 'settings',
    component: SettingsView,
    meta: { requiresUser: true, requiresPin: true }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

// Navigation guard
router.beforeEach((to, from, next) => {
  const userStore = JSON.parse(localStorage.getItem('currentUser') || 'null')

  if (to.meta.requiresUser && !userStore) {
    next({ name: 'login' })
  } else {
    next()
  }
})

export default router
