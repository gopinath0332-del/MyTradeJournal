<script setup lang="ts">
import { provide, onMounted, onUnmounted, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import AuthGuard from './components/auth/AuthGuard.vue'
import { useAuthStore, useUIStore, useLiveDataStore } from './stores'
import ProfileSelector from './components/ProfileSelector.vue'
import type { Trade as TradeType } from '@/types'

const router = useRouter()
const authStore = useAuthStore()
const uiStore = useUIStore()
useLiveDataStore() // Initialize live data store

// Destructure store state with storeToRefs to maintain reactivity
const { user, isAuthenticated } = storeToRefs(authStore)
const {
  toasts,
  isMobileMenuOpen,
  isSidebarCollapsed,
  editingTrade,
  themePreference
} = storeToRefs(uiStore)

const themeButton = computed<{ label: string }>(() => {
  switch (themePreference.value) {
    case 'light': return { label: 'Light theme' }
    case 'dark': return { label: 'Dark theme' }
    default: return { label: 'System theme' }
  }
})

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

// Listen for profile changes and reload data
const handleProfileChange = (): void => {
  // Components will automatically react to profile change via the composable
  // Force reload current route to refresh data
  const currentRoute = router.currentRoute.value
  router.push('/temp-redirect').then(() => {
    router.push(currentRoute.fullPath)
  })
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
      <!-- Mobile Header -->
      <div class="mobile-header">
        <button class="mobile-menu-toggle" aria-label="Toggle navigation menu" @click="toggleMobileMenu">
          <span class="hamburger-line" :class="{ active: isMobileMenuOpen }" />
          <span class="hamburger-line" :class="{ active: isMobileMenuOpen }" />
          <span class="hamburger-line" :class="{ active: isMobileMenuOpen }" />
        </button>
        <h1 class="mobile-title">
          Trade Journal
        </h1>
        <div class="mobile-profile-selector">
          <ProfileSelector @open-manager="openProfileManager" />
        </div>
      </div>

      <!-- Mobile Menu Overlay -->
      <div v-if="isMobileMenuOpen" class="mobile-menu-overlay" @click="isMobileMenuOpen = false" />

      <!-- Left Sidebar Navigation -->
      <nav class="sidebar-nav" :class="{ 'sidebar-nav--open': isMobileMenuOpen, 'sidebar-nav--collapsed': isSidebarCollapsed }">
        <!-- Sidebar Header -->
        <div class="sidebar-header">
          <h1 v-if="!isSidebarCollapsed" class="sidebar-logo">
            Trade Journal
          </h1>
          <!-- Desktop Toggle Button -->
          <button class="sidebar-toggle desktop-only" aria-label="Toggle sidebar" @click="toggleSidebar">
            <span class="toggle-icon">{{ isSidebarCollapsed ? '→' : '←' }}</span>
          </button>
        </div>

        <!-- Navigation Menu -->
        <ul class="nav-list">
          <li class="nav-item">
            <RouterLink
              to="/dashboard"
              class="nav-link"
              active-class="active"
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
              ><rect
                x="3"
                y="3"
                width="7"
                height="9"
              /><rect
                x="14"
                y="3"
                width="7"
                height="5"
              /><rect
                x="14"
                y="12"
                width="7"
                height="9"
              /><rect
                x="3"
                y="16"
                width="7"
                height="5"
              /></svg>
              <span class="nav-text">Dashboard</span>
            </RouterLink>
          </li>
          <li class="nav-item">
            <RouterLink
              to="/calculator"
              class="nav-link"
              active-class="active"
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
              ><rect
                x="4"
                y="2"
                width="16"
                height="20"
                rx="2"
              /><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8" /></svg>
              <span class="nav-text">Position Size Calculator</span>
            </RouterLink>
          </li>
          <li class="nav-item">
            <RouterLink
              to="/history"
              class="nav-link"
              active-class="active"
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
              ><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>
              <span class="nav-text">Trade History</span>
            </RouterLink>
          </li>
          <li class="nav-item">
            <RouterLink
              to="/statistics"
              class="nav-link"
              active-class="active"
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
              ><path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 6-6" /></svg>
              <span class="nav-text">Statistics</span>
            </RouterLink>
          </li>
          <li class="nav-item">
            <RouterLink
              to="/calendar"
              class="nav-link"
              active-class="active"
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
              ><rect
                x="3"
                y="4"
                width="18"
                height="18"
                rx="2"
              /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
              <span class="nav-text">Calendar</span>
            </RouterLink>
          </li>
          <li class="nav-item">
            <RouterLink
              to="/heatmap"
              class="nav-link"
              active-class="active"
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
              ><rect
                x="3"
                y="3"
                width="18"
                height="18"
                rx="2"
              /><path d="M3 9h18M3 15h18M9 3v18M15 3v18" /></svg>
              <span class="nav-text">Heatmap</span>
            </RouterLink>
          </li>
          <li class="nav-item">
            <RouterLink
              to="/lessons"
              class="nav-link"
              active-class="active"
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
              ><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></svg>
              <span class="nav-text">Lessons</span>
            </RouterLink>
          </li>
          <li class="nav-item">
            <RouterLink
              to="/profiles"
              class="nav-link"
              active-class="active"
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
              ><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
              <span class="nav-text">Profiles</span>
            </RouterLink>
          </li>
          <li class="nav-item">
            <RouterLink
              to="/trade"
              class="nav-link"
              active-class="active"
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
              ><path d="M12 5v14M5 12h14" /></svg>
              <span class="nav-text">Log Trade</span>
            </RouterLink>
          </li>
        </ul>

        <!-- Sidebar Footer -->
        <div class="sidebar-footer">
          <!-- Profile Selector (Desktop) -->
          <div class="desktop-profile-selector">
            <ProfileSelector @open-manager="openProfileManager" />
          </div>

          <!-- User Info -->
          <div v-if="isAuthenticated" class="sidebar-user-info">
            <div class="user-profile-display">
              <img
                v-if="user?.photoURL"
                :src="user.photoURL"
                :alt="user.displayName || 'User'"
                class="user-avatar"
              >
              <span v-else class="user-avatar-placeholder">
                {{ user?.displayName?.charAt(0) || '?' }}
              </span>
              <div v-if="!isSidebarCollapsed" class="user-details">
                <span class="user-name">{{ user?.displayName }}</span>
                <span class="user-email-small">{{ user?.email }}</span>
              </div>
            </div>

            <!-- Theme Toggle: cycles system → light → dark -->
            <button
              class="theme-button"
              :title="`${themeButton.label} (click to change)`"
              :aria-label="`${themeButton.label}. Click to change theme`"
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

            <!-- Logout Button -->
            <button class="logout-button" @click="handleSignOut">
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
              <span v-if="!isSidebarCollapsed" class="nav-text">Log Out</span>
            </button>
          </div>
        </div>
      </nav>

      <!-- Main Content Area -->
      <div class="main-wrapper" :class="{ 'main-wrapper--expanded': isSidebarCollapsed }">
        <main>
          <RouterView />
        </main>
      </div>

      <!-- Toast Container -->
      <div class="toast-container">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="toast"
          :class="toast.type"
        >
          <div class="toast-header">
            <strong>{{ toast.title }}</strong>
            <button class="close-button" @click="uiStore.removeToast(toast.id)">&times;</button>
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
/* Toast Styles */
.toast-container {
  position: fixed;
  top: 20px;
  left: 20px;
  right: 20px;
  z-index: 1000;
}

@media (min-width: 768px) {
  .toast-container {
    left: auto;
    width: auto;
    max-width: 400px;
  }
}

.toast {
  min-width: auto;
  margin-bottom: 10px;
  padding: 15px 20px;
  border-radius: 4px;
  background: var(--bg-ffffff);
  box-shadow: 0 0 0 1px var(--color-border);
  animation: slideIn 0.3s ease-in-out;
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
  margin-bottom: 5px;
}

.toast.success {
  background-color: #059669;
  color: white;
}

.toast.error {
  background-color: #ef4444;
  color: white;
}

.toast.info {
  background-color: #3b82f6;
  color: white;
}

.close-button {
  background: none;
  border: none;
  color: inherit;
  cursor: pointer;
  font-size: 18px;
  padding: 0 5px;
}

@keyframes slideIn {
  from {
    transform: translateX(100%);
    opacity: 0;
  }

  to {
    transform: translateX(0);
    opacity: 1;
  }
}

/* App Container with Sidebar Layout */
.app-container {
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 100vh;
  background: var(--bg-f8f9fa);
}

@media (max-width: 767px) {
  .app-container {
    flex-direction: column;
  }
}

/* Mobile Header */
.mobile-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  background: var(--bg-ffffff);
  border-bottom: 1px solid var(--bd-e5e7eb);
  position: sticky;
  top: 0;
  z-index: 100;
}

.mobile-title {
  font-size: 1.25rem;
  margin: 0;
  color: #2563eb;
  flex: 1;
  text-align: center;
}

.mobile-profile-selector {
  display: flex;
  align-items: center;
}

@media (min-width: 768px) {
  .mobile-header {
    display: none;
  }
}

/* Sidebar Navigation */
.sidebar-nav {
  width: 280px;
  background: var(--bg-ffffff);
  border-right: 1px solid var(--bd-e5e7eb);
  display: flex;
  flex-direction: column;
  position: fixed;
  left: 0;
  top: 0;
  height: 100vh;
  overflow-y: auto;
  overflow-x: hidden;
  z-index: 1000;
  transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* Collapsed State */
.sidebar-nav--collapsed {
  width: 80px;
}

@media (max-width: 767px) {
  .sidebar-nav {
    position: fixed;
    transform: translateX(-100%);
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    width: 280px;
  }

  .sidebar-nav--open {
    transform: translateX(0);
  }

  /* Don't allow collapse on mobile */
  .sidebar-nav--collapsed {
    width: 280px;
  }
}

/* Sidebar Header */
.sidebar-header {
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--bd-e5e7eb);
  background: var(--color-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  position: relative;
  min-height: 64px;
}

.sidebar-nav--collapsed .sidebar-header {
  padding: 1rem;
  justify-content: center;
}

.sidebar-logo {
  font-size: 1.125rem;
  margin: 0;
  color: var(--color-text);
  font-weight: 600;
  text-align: left;
  flex: 1;
  transition: all 0.3s ease;
  white-space: nowrap;
  overflow: hidden;
}

/* Sidebar Toggle Button */
.sidebar-toggle {
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s ease;
  color: var(--color-text-muted);
  font-size: 1.125rem;
  flex-shrink: 0;
  line-height: 1;
}

.sidebar-toggle:hover {
  background: var(--color-surface-muted);
}

.sidebar-nav--collapsed .sidebar-toggle {
  position: absolute;
  /* right: -18px; */
  top: 50%;
  transform: translateY(-50%);
  background: var(--bg-ffffff);
  color: #2563eb;
  border: 1px solid var(--bd-e5e7eb);
  z-index: 10;
}

.sidebar-nav--collapsed .sidebar-toggle:hover {
  background: var(--bg-f9fafb);
}

.toggle-icon {
  display: block;
  transition: transform 0.3s ease;
}

@media (max-width: 767px) {
  .desktop-only {
    display: none !important;
  }
}

/* Sidebar User Section */
.sidebar-footer {
  margin-top: auto;
  padding: 1rem;
  border-top: 1px solid var(--bd-e5e7eb);
  background: var(--bg-f9fafb);
  transition: padding 0.3s ease;
}

.sidebar-nav--collapsed .sidebar-footer {
  padding: 0.75rem 0.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.desktop-profile-selector {
  margin-bottom: 1rem;
  transition: opacity 0.2s ease;
}

.sidebar-nav--collapsed .desktop-profile-selector {
  opacity: 0;
  height: 0;
  overflow: hidden;
  margin-bottom: 0;
}

@media (max-width: 767px) {
  .desktop-profile-selector {
    display: none;
  }
}

/* Sidebar User Info Section */
.sidebar-user-info {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  border-top: 1px solid var(--bd-e5e7eb);
}

.user-profile-display {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem;
  background: var(--bg-ffffff);
  border: 1px solid var(--bd-e5e7eb);
  border-radius: 6px;
  min-height: 56px;
}

.sidebar-nav--collapsed .user-profile-display {
  justify-content: center;
  padding: 0.5rem;
}

.sidebar-nav--collapsed .sidebar-user-info {
  padding: 0.5rem;
}

.user-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.user-avatar-placeholder {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #2563eb;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 1.125rem;
  flex-shrink: 0;
}

.user-details {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  flex: 1;
  min-width: 0;
}

.user-name {
  font-weight: 600;
  color: var(--fg-1f2937);
  font-size: 0.875rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  width: 100%;
}

.user-email-small {
  font-size: 0.75rem;
  color: var(--fg-6b7280);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  width: 100%;
}

/* Mobile Menu Toggle */
.mobile-menu-toggle {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  width: 30px;
  height: 24px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
}

@media (min-width: 768px) {
  .mobile-menu-toggle {
    display: none;
  }
}

.hamburger-line {
  width: 100%;
  height: 3px;
  background-color: #2563eb;
  border-radius: 2px;
  transition: all 0.3s ease;
  transform-origin: center;
}

.hamburger-line.active:nth-child(1) {
  transform: rotate(45deg) translate(6px, 6px);
}

.hamburger-line.active:nth-child(2) {
  opacity: 0;
}

.hamburger-line.active:nth-child(3) {
  transform: rotate(-45deg) translate(6px, -6px);
}

/* Mobile Menu Overlay */
.mobile-menu-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 999;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* Navigation List */
.nav-list {
  list-style: none;
  padding: 1rem 0.5rem;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}

.sidebar-nav--collapsed .nav-list {
  padding: 1rem 0.5rem;
  gap: 0.75rem;
  align-items: center;
}

/* Logout Button */
.theme-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.75rem 1rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  color: var(--color-text);
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  white-space: nowrap;
  min-height: 48px;
  font-size: 0.875rem;
}

.theme-button:hover {
  background: var(--color-surface-strong);
  border-color: var(--color-border-strong);
}

.sidebar-nav--collapsed .theme-button {
  padding: 0.75rem;
  min-width: 48px;
}

.sidebar-nav--collapsed .theme-button .nav-text {
  display: none;
}

.logout-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.75rem 1rem;
  background: var(--bg-fee2e2);
  border: 1px solid var(--bd-fecaca);
  border-radius: 6px;
  color: #ef4444;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  white-space: nowrap;
  min-height: 48px;
  font-size: 0.875rem;
}

.logout-button:hover {
  background: var(--bg-fecaca);
  border-color: #ef4444;
  box-shadow: 0 0 0 1px var(--color-border);
}

.logout-button:active {
  box-shadow: 0 0 0 1px var(--color-border);
}

.sidebar-nav--collapsed .logout-button {
  padding: 0.75rem;
  min-width: 48px;
}

.sidebar-nav--collapsed .logout-button .nav-text {
  display: none;
}

.sidebar-nav--collapsed .logout-button .nav-icon {
  font-size: 1.25rem;
}

.nav-item {
  position: relative;
}

/* Navigation Links */
.nav-link {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.875rem 1rem;
  text-decoration: none;
  color: #64748b;
  font-weight: 500;
  border-radius: 6px;
  transition: background-color 0.15s, color 0.15s;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  margin: 0 0.25rem;
  white-space: nowrap;
  min-height: 48px;
}

.sidebar-nav--collapsed .nav-link {
  justify-content: center;
  padding: 0.75rem;
  margin: 0;
  min-height: 48px;
  width: 56px;
  flex-shrink: 0;
}

.nav-link:hover {
  background: var(--color-surface-muted);
  color: var(--color-text);
}

.nav-link.active {
  background: var(--color-surface-strong);
  color: var(--color-text);
  font-weight: 600;
}

.nav-link.active::after {
  content: '';
  position: absolute;
  left: 0;
  top: 25%;
  width: 3px;
  height: 50%;
  background: var(--primary-color);
}

.nav-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.nav-text {
  font-size: 0.9375rem;
  position: relative;
  z-index: 1;
  letter-spacing: 0.3px;
  transition: opacity 0.2s ease;
}

.sidebar-nav--collapsed .nav-text {
  opacity: 0;
  width: 0;
  overflow: hidden;
}

/* Main Content Area */
.main-wrapper {
  flex: 1;
  min-width: 0;
  margin-left: 280px;
  min-height: 100vh;
  background: var(--color-bg);
  transition: margin-left 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.main-wrapper--expanded {
  margin-left: 80px;
}

@media (max-width: 767px) {
  .main-wrapper {
    margin-left: 0;
  }

  .main-wrapper--expanded {
    margin-left: 0;
  }
}

main {
  width: 100%;
  box-sizing: border-box;
  padding: 1.5rem;
  min-height: calc(100vh - 3rem);
}

@media (min-width: 768px) {
  main {
    padding: 2rem;
  }
}

/* Style for nav buttons (like sign out) */
.nav-button {
  width: 100%;
  background: none;
  border: none;
  cursor: pointer;
  font-family: inherit;
  font-size: inherit;
}
</style>
