import { createRouter, createWebHistory } from 'vue-router'

// Lazy loading components for better performance
const DashboardStats = () => import('../components/dashboard/DashboardStats.vue')
const TradeHistory = () => import('../components/trade/TradeHistory.vue')
const StatisticsView = () => import('../components/StatisticsView.vue')
const CalendarView = () => import('../components/CalendarView.vue')
const HeatmapView = () => import('../components/HeatmapView.vue')
const TradeForm = () => import('../components/trade/TradeForm.vue')
const OrderImport = () => import('../components/trade/OrderImport.vue')
const LessonsLibrary = () => import('../components/LessonsLibrary.vue')
const ProfileManager = () => import('../components/ProfileManager.vue')
const ProfileMigrationTool = () => import('../components/ProfileMigrationTool.vue')
const FirebaseDebug = () => import('../components/debug/FirebaseDebug.vue')
const PositionSizeCalculator = () => import('../components/PositionSizeCalculator.vue')

const routes = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/debug',
    name: 'FirebaseDebug',
    component: FirebaseDebug,
    meta: {
      title: 'Firebase Debug'
    }
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: DashboardStats,
    meta: {
      title: 'Dashboard'
    }
  },
  {
    path: '/history',
    name: 'TradeHistory',
    component: TradeHistory,
    meta: {
      title: 'Trade History'
    }
  },
  {
    path: '/statistics',
    name: 'Statistics',
    component: StatisticsView,
    meta: {
      title: 'Statistics'
    }
  },
  {
    path: '/calendar',
    name: 'Calendar',
    component: CalendarView,
    meta: {
      title: 'Calendar'
    }
  },
  {
    path: '/heatmap',
    name: 'Heatmap',
    component: HeatmapView,
    meta: {
      title: 'Heatmap'
    }
  },
  {
    path: '/lessons',
    name: 'Lessons',
    component: LessonsLibrary,
    meta: {
      title: 'Lessons Library'
    }
  },
  {
    path: '/profiles',
    name: 'Profiles',
    component: ProfileManager,
    meta: {
      title: 'Profile Management'
    }
  },
  {
    path: '/profile-migration',
    name: 'ProfileMigration',
    component: ProfileMigrationTool,
    meta: {
      title: 'Profile Migration'
    }
  },
  {
    path: '/trade',
    name: 'LogTrade',
    component: TradeForm,
    // Old import links and bookmarks
    beforeEnter: (to) => to.query.import === 'kite' ? { path: '/import' } : true,
    meta: {
      title: 'Log Trade'
    }
  },
  {
    path: '/import',
    name: 'OrderImport',
    component: OrderImport,
    meta: {
      title: 'Import from Kite'
    }
  },
  {
    path: '/trade/edit/:id',
    name: 'EditTrade',
    component: TradeForm,
    meta: {
      title: 'Edit Trade'
    },
    props: true
  },
  {
    path: '/calculator',
    name: 'PositionSizeCalculator',
    component: PositionSizeCalculator,
    meta: {
      title: 'Position Size Calculator'
    }
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  // New page starts at the top; Back/Forward return to where you were
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.path !== from.path) return { top: 0 }
    return false
  }
})

// Navigation guard to update document title
router.beforeEach((to, from, next) => {
  if (to.meta?.title) {
    document.title = `${to.meta.title} - Trade Journal`
  }
  next()
})

export default router
