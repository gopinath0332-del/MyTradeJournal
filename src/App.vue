<script setup lang="ts">
import { provide, onMounted, onUnmounted, computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import AuthGuard from './components/auth/AuthGuard.vue'
import { useAuthStore, useUIStore } from './stores'
import ProfileSelector from './components/ProfileSelector.vue'
import type { Trade as TradeType } from '@/types'
import { useEscapeKey } from '@/composables/useEscapeKey'

const router = useRouter()
const authStore = useAuthStore()
const uiStore = useUIStore()

// Destructure store state with storeToRefs to maintain reactivity
const { user, isAuthenticated } = storeToRefs(authStore)
const {
  toasts,
  isMobileMenuOpen,
  isSidebarCollapsed,
  editingTrade,
  themePreference
} = storeToRefs(uiStore)

useEscapeKey(() => isMobileMenuOpen.value, () => uiStore.closeMobileMenu())

const themeButton = computed<{ label: string }>(() => {
  switch (themePreference.value) {
    case 'light': return { label: 'Light' }
    case 'dark': return { label: 'Dark' }
    default: return { label: 'System' }
  }
})

// short: label for the narrow phone bottom bar
interface NavItem { to: string, label: string, icon: string[], short?: string }
interface NavGroup { title: string, items: NavItem[] }

// Icons are stroke paths on a 24×24 grid
const ICON = {
  dashboard: ['M3 3h7v9H3z', 'M14 3h7v5h-7z', 'M14 12h7v9h-7z', 'M3 16h7v5H3z'],
  calendar: ['M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M16 2v4M8 2v4M3 10h18'],
  statistics: ['M3 3v18h18', 'M8 17V9M13 17V5M18 17v-6'],
  heatmap: ['M3 3h5v5H3z', 'M10 3h5v5h-5z', 'M17 3h4v5h-4z', 'M3 10h5v5H3z', 'M10 10h5v5h-5z', 'M3 17h5v4H3z'],
  history: ['M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
  import: ['M12 3v12M7 10l5 5 5-5M5 21h14'],
  lessons: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z'],
  calculator: ['M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z', 'M8 6h8M8 11h2M14 11h2M8 15h2M14 15h2M8 19h8'],
  profiles: ['M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z', 'M2.5 20a6.5 6.5 0 0 1 13 0', 'M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-3-5.5'],
  plus: ['M12 5v14M5 12h14'],
  more: ['M4 6h16M4 12h16M4 18h16']
}

const navGroups: NavGroup[] = [
  { title: 'Overview', items: [
    { to: '/dashboard', label: 'Dashboard', icon: ICON.dashboard },
    { to: '/calendar', label: 'Calendar', icon: ICON.calendar },
    { to: '/statistics', label: 'Statistics', icon: ICON.statistics },
    { to: '/heatmap', label: 'Heatmap', icon: ICON.heatmap }
  ] },
  { title: 'Trades', items: [
    { to: '/history', label: 'History', icon: ICON.history },
    { to: '/trade?import=kite', label: 'Import from Kite', icon: ICON.import }
  ] },
  { title: 'Grow', items: [
    { to: '/lessons', label: 'Lessons', icon: ICON.lessons },
    { to: '/calculator', label: 'Position size', icon: ICON.calculator }
  ] },
  { title: 'Account', items: [
    { to: '/profiles', label: 'Profiles', icon: ICON.profiles }
  ] }
]

const bottomNav: NavItem[] = [
  { to: '/dashboard', label: 'Home', icon: ICON.dashboard },
  { to: '/calculator', label: 'Position size', short: 'Position', icon: ICON.calculator },
  { to: '/trade', label: 'Log trade', icon: ICON.plus },
  { to: '/history', label: 'History', icon: ICON.history }
]

// Provide the shared state to child components for backward compatibility
provide('editingTrade', editingTrade)

// Function to start editing a trade
const startEditingTrade = (trade: TradeType): void => {
  uiStore.setEditingTrade(trade)
  router.push({ name: 'EditTrade', params: { id: trade.id || '' } })
}

// Function to handle navigation and close mobile menu
const navigateTo = (routeName: string): void => {
  router.push({ name: routeName })
  uiStore.closeMobileMenu()
}

// Toggle mobile menu
const toggleMobileMenu = (): void => {
  uiStore.toggleMobileMenu()
}

// Toggle sidebar (desktop)
const toggleSidebar = (): void => {
  uiStore.toggleSidebar()
}

// Handle sign out
const handleSignOut = async(): Promise<void> => {
  try {
    uiStore.closeUserMenu()
    uiStore.closeMobileMenu()
    await authStore.signOut()
    uiStore.showToast('success', 'Signed Out', 'You have been successfully signed out.')
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to sign out'
    uiStore.showToast('error', 'Sign Out Failed', message)
  }
}

// Handle profile manager opening
const openProfileManager = (): void => {
  router.push({ name: 'Profiles' })
  uiStore.closeMobileMenu()
}

// On profile change, remount the current view in place so it reloads its data
// (no detour through a fake route, so the URL and history stay put)
const viewKey = ref(0)
const handleProfileChange = (): void => {
  viewKey.value++
}

// Close user menu when clicking outside
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const handleClickOutside = (event: any): void => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const target = event.target as any
  if (!target.closest('.user-menu-wrapper')) {
    uiStore.closeUserMenu()
  }
}

// Add event listeners
onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('profile-changed', handleProfileChange)
    document.addEventListener('click', handleClickOutside)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('profile-changed', handleProfileChange)
    document.removeEventListener('click', handleClickOutside)
  }
})

// Function to refresh dashboard data (may not be needed with router)
const refreshDashboard = (): void => {
  // With router, we could navigate to dashboard to refresh
  if (router.currentRoute.value.name === 'Dashboard') {
    window.location.reload()
  }
}

// Provide functions to child components for backward compatibility
provide('startEditingTrade', startEditingTrade)
provide('showToast', uiStore.showToast)
provide('refreshDashboard', refreshDashboard)
provide('navigateTo', navigateTo)
</script>

<template>
  <AuthGuard>
    <div class="app-container">
      <!-- Phone header -->
      <header class="mobile-header">
        <RouterLink to="/dashboard" class="brand brand--small" aria-label="TradeJournal, go to dashboard">
          <svg
            class="brand-mark"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          ><path d="M3 17l6-6 4 4 8-8" /><path d="M14 7h7v7" /></svg>
          <span>TradeJournal</span>
        </RouterLink>
        <div class="mobile-profile-selector">
          <ProfileSelector @open-manager="openProfileManager" />
        </div>
      </header>

      <!-- Drawer backdrop (phone) -->
      <div v-if="isMobileMenuOpen" class="mobile-menu-overlay" @click="isMobileMenuOpen = false" />

      <!-- Sidebar: fixed on desktop, a drawer opened from "More" on phones -->
      <nav
        id="main-nav"
        class="sidebar-nav"
        aria-label="Main"
        :class="{ 'sidebar-nav--open': isMobileMenuOpen, 'sidebar-nav--collapsed': isSidebarCollapsed }"
      >
        <div class="sidebar-header">
          <RouterLink
            to="/dashboard"
            class="brand"
            aria-label="TradeJournal, go to dashboard"
            @click="isMobileMenuOpen = false"
          >
            <svg
              class="brand-mark"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            ><path d="M3 17l6-6 4 4 8-8" /><path d="M14 7h7v7" /></svg>
            <span v-if="!isSidebarCollapsed">TradeJournal</span>
          </RouterLink>
          <button
            class="sidebar-toggle desktop-only"
            :aria-label="isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'"
            :aria-expanded="!isSidebarCollapsed"
            @click="toggleSidebar"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            ><path :d="isSidebarCollapsed ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'" /></svg>
          </button>
        </div>

        <div class="nav-groups">
          <section
            v-for="group in navGroups"
            :key="group.title"
            class="nav-group"
            :aria-label="group.title"
          >
            <h2 v-if="!isSidebarCollapsed" class="nav-group-title">
              {{ group.title }}
            </h2>
            <ul class="nav-list">
              <li v-for="item in group.items" :key="item.to" class="nav-item">
                <RouterLink
                  :to="item.to"
                  class="nav-link"
                  :active-class="item.to.includes('?') ? '' : 'active'"
                  :exact-active-class="item.to.includes('?') ? '' : 'active'"
                  :title="isSidebarCollapsed ? item.label : undefined"
                  @click="isMobileMenuOpen = false"
                >
                  <svg
                    class="nav-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path v-for="d in item.icon" :key="d" :d="d" />
                  </svg>
                  <span class="nav-text">{{ item.label }}</span>
                </RouterLink>
              </li>
            </ul>
          </section>
        </div>

        <div class="sidebar-footer">
          <div class="desktop-profile-selector">
            <ProfileSelector @open-manager="openProfileManager" />
          </div>

          <div v-if="isAuthenticated" class="sidebar-user-info">
            <div class="user-profile-display">
              <img
                v-if="user?.photoURL"
                :src="user.photoURL"
                :alt="user.displayName || 'User'"
                class="user-avatar"
              >
              <span v-else class="user-avatar-placeholder" aria-hidden="true">
                {{ user?.displayName?.charAt(0) || '?' }}
              </span>
              <div v-if="!isSidebarCollapsed" class="user-details">
                <span class="user-name">{{ user?.displayName }}</span>
                <span class="user-email-small">{{ user?.email }}</span>
              </div>
            </div>

            <div class="footer-actions">
              <!-- Theme: cycles system → light → dark -->
              <button
                class="footer-button"
                :title="`Theme: ${themeButton.label} (click to change)`"
                :aria-label="`Theme: ${themeButton.label}. Click to change`"
                @click="uiStore.cycleTheme()"
              >
                <svg
                  class="nav-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                ><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" /></svg>
                <span v-if="!isSidebarCollapsed" class="nav-text">{{ themeButton.label }}</span>
              </button>
              <button class="footer-button footer-button--quiet" title="Log out" @click="handleSignOut">
                <svg
                  class="nav-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                ><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
                <span v-if="!isSidebarCollapsed" class="nav-text">Log out</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div class="main-wrapper" :class="{ 'main-wrapper--expanded': isSidebarCollapsed }">
        <main>
          <RouterView :key="viewKey" />
        </main>
      </div>

      <!-- Phone bottom bar -->
      <nav class="bottom-nav" aria-label="Quick">
        <RouterLink
          v-for="item in bottomNav"
          :key="item.to"
          :to="item.to"
          class="bottom-link"
          :class="{ 'bottom-link--primary': item.to === '/trade' }"
          :aria-label="item.short ? item.label : undefined"
          active-class="active"
          exact-active-class="active"
        >
          <span class="bottom-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              :stroke-width="item.to === '/trade' ? 2.5 : 2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path v-for="d in item.icon" :key="d" :d="d" />
            </svg>
          </span>
          <span class="bottom-label">{{ item.short || item.label }}</span>
        </RouterLink>
        <button
          class="bottom-link"
          aria-controls="main-nav"
          :aria-expanded="isMobileMenuOpen"
          @click="toggleMobileMenu"
        >
          <span class="bottom-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            ><path :d="ICON.more[0]" /></svg>
          </span>
          <span class="bottom-label">More</span>
        </button>
      </nav>

      <!-- Toasts -->
      <div class="toast-container" role="status" aria-live="polite">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="toast"
          :class="toast.type"
        >
          <div class="toast-header">
            <strong>{{ toast.title }}</strong>
            <button class="close-button" aria-label="Dismiss" @click="uiStore.removeToast(toast.id)">&times;</button>
          </div>
          <div class="toast-body">
            {{ toast.message }}
          </div>
        </div>
      </div>
    </div>
  </AuthGuard>
</template>

<style>
/* ---------- Toasts ---------- */
.toast-container {
  position: fixed;
  top: 16px;
  left: 16px;
  right: 16px;
  z-index: 1100;
}

@media (min-width: 768px) {
  .toast-container {
    left: auto;
    max-width: 400px;
  }
}

.toast {
  margin-bottom: 10px;
  padding: 12px 16px;
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border-strong);
  border-left-width: 4px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.25);
  animation: slideIn 0.25s ease-out;
}

@media (min-width: 768px) {
  .toast {
    min-width: 300px;
  }
}

.toast-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 2px;
}

.toast-body {
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.toast.success { border-left-color: var(--color-profit); }
.toast.error { border-left-color: var(--color-loss); }
.toast.info { border-left-color: var(--color-info); }
.toast.warning { border-left-color: var(--color-warning); }

.close-button {
  min-height: 32px;
  min-width: 32px;
  padding: 0;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 20px;
}

@keyframes slideIn {
  from { transform: translateX(16px); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}

/* ---------- Layout ---------- */
.app-container {
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 100vh;
  background: var(--color-bg);
}

@media (max-width: 767px) {
  .app-container {
    flex-direction: column;
  }
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--color-text);
  text-decoration: none;
  font-weight: 700;
  font-size: 17px;
  letter-spacing: -0.01em;
  white-space: nowrap;
}

.brand:hover {
  color: var(--color-text);
}

.brand-mark {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  color: var(--color-info);
}

.brand--small .brand-mark {
  width: 24px;
  height: 24px;
}

/* ---------- Phone header ---------- */
.mobile-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  background: var(--color-nav);
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  z-index: 100;
}

.mobile-profile-selector {
  display: flex;
  align-items: center;
  min-width: 0;
}

@media (min-width: 768px) {
  .mobile-header {
    display: none;
  }
}

/* ---------- Sidebar ---------- */
.sidebar-nav {
  width: 248px;
  box-sizing: border-box;
  background: var(--color-nav);
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  position: fixed;
  left: 0;
  top: 0;
  height: 100vh;
  overflow-y: auto;
  overflow-x: hidden;
  z-index: 1000;
  transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.sidebar-nav--collapsed {
  width: 76px;
}

@media (max-width: 767px) {
  .sidebar-nav {
    width: 280px;
    max-width: 85vw;
    transform: translateX(-100%);
    transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .sidebar-nav--open {
    transform: translateX(0);
  }

  .sidebar-nav--collapsed {
    width: 280px;
  }
}

.sidebar-header {
  padding: 20px 16px 8px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 48px;
}

.sidebar-nav--collapsed .sidebar-header {
  flex-direction: column;
  padding: 20px 8px 8px;
}

.sidebar-toggle {
  width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 8px;
  color: var(--color-text-muted);
}

.sidebar-toggle svg {
  width: 18px;
  height: 18px;
}

.sidebar-toggle:hover {
  background: var(--color-surface-strong);
  border-color: var(--color-border);
}

@media (max-width: 767px) {
  .desktop-only {
    display: none !important;
  }
}

.nav-groups {
  flex: 1;
  padding: 4px 12px 12px;
}

.nav-group-title {
  margin: 0;
  padding: 16px 12px 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

.sidebar-nav--collapsed .nav-group + .nav-group {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--color-border);
}

.nav-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 8px;
  text-decoration: none;
  color: var(--color-text-muted);
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  transition: background-color 0.15s, color 0.15s;
}

.sidebar-nav--collapsed .nav-link {
  justify-content: center;
  padding: 0;
  min-height: 44px;
}

.nav-link:hover {
  background: var(--color-surface-strong);
  color: var(--color-text);
}

.nav-link.active {
  background: var(--color-accent-soft);
  color: var(--color-accent-text);
  font-weight: 600;
}

.nav-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.sidebar-nav--collapsed .nav-text {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

/* ---------- Sidebar footer ---------- */
.sidebar-footer {
  padding: 12px;
  border-top: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.desktop-profile-selector {
  min-width: 0;
}

.sidebar-nav--collapsed .desktop-profile-selector {
  display: none;
}

@media (max-width: 767px) {
  .desktop-profile-selector {
    display: none;
  }
}

.sidebar-user-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.user-profile-display {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px;
}

.sidebar-nav--collapsed .user-profile-display {
  justify-content: center;
}

.user-avatar,
.user-avatar-placeholder {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  flex-shrink: 0;
}

.user-avatar {
  object-fit: cover;
}

.user-avatar-placeholder {
  display: grid;
  place-items: center;
  background: var(--color-accent-soft);
  color: var(--color-accent-text);
  font-weight: 600;
}

.user-details {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.user-name,
.user-email-small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-name {
  font-weight: 600;
  font-size: 13px;
  color: var(--color-text);
}

.user-email-small {
  font-size: 12px;
  color: var(--color-text-muted);
}

.footer-actions {
  display: flex;
  gap: 6px;
  min-width: 0;
}

.footer-button .nav-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-nav--collapsed .footer-actions {
  flex-direction: column;
}

.footer-button {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 10px;
  font-size: 13px;
  white-space: nowrap;
}

.footer-button--quiet {
  flex: 0 0 auto;
}

/* ---------- Phone bottom bar and drawer ---------- */
.mobile-menu-overlay {
  position: fixed;
  inset: 0;
  background: var(--color-overlay);
  z-index: 999;
}

.bottom-nav {
  display: none;
}

@media (max-width: 767px) {
  .bottom-nav {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 900;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
    background: var(--color-nav);
    border-top: 1px solid var(--color-border);
  }
}

.bottom-link {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 52px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--color-text-muted);
  text-decoration: none;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}

.bottom-link:hover {
  background: transparent;
  color: var(--color-text);
}

.bottom-link.active {
  color: var(--color-accent-text);
  font-weight: 600;
}

.bottom-icon svg {
  display: block;
  width: 22px;
  height: 22px;
}

.bottom-link--primary .bottom-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-top: -18px;
  border-radius: 50%;
  background: var(--color-accent);
  color: #fff;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.4);
}

.bottom-link--primary .bottom-label {
  color: var(--color-text);
}

/* ---------- Main ---------- */
.main-wrapper {
  flex: 1;
  min-width: 0;
  margin-left: 248px;
  min-height: 100vh;
  background: var(--color-bg);
  transition: margin-left 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.main-wrapper--expanded {
  margin-left: 76px;
}

@media (max-width: 767px) {
  .main-wrapper,
  .main-wrapper--expanded {
    margin-left: 0;
    padding-bottom: calc(72px + env(safe-area-inset-bottom));
  }
}

main {
  width: 100%;
  box-sizing: border-box;
  padding: 16px;
  min-height: calc(100vh - 3rem);
}

@media (min-width: 768px) {
  main {
    padding: 24px 32px 40px;
  }
}
</style>
