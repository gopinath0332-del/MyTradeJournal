import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Trade } from '@/types'

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

// Keep in sync with the inline script in index.html
const THEME_STORAGE_KEY = 'mtj-theme'
const THEME_ORDER: ThemePreference[] = ['system', 'light', 'dark']

function readThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  } catch {
    // localStorage unavailable (private mode etc.): fall back to system
  }
  return 'system'
}

const darkQuery = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-color-scheme: dark)')
  : null

interface Toast {
  id: number
  type: 'success' | 'error' | 'info' | 'warning'
  title: string
  message: string
}

export const useUIStore = defineStore('ui', () => {
  // State
  const toasts = ref<Toast[]>([])
  const isMobileMenuOpen = ref<boolean>(false)
  const showUserMenu = ref<boolean>(false)
  const isSidebarCollapsed = ref<boolean>(false)
  const editingTrade = ref<Trade | null>(null)
  const themePreference = ref<ThemePreference>(readThemePreference())
  const systemPrefersDark = ref<boolean>(darkQuery?.matches ?? false)

  const resolvedTheme = computed<ResolvedTheme>(() => {
    if (themePreference.value === 'system') return systemPrefersDark.value ? 'dark' : 'light'
    return themePreference.value
  })

  function applyTheme(): void {
    if (typeof document === 'undefined') return
    document.documentElement.dataset.theme = resolvedTheme.value
  }

  darkQuery?.addEventListener('change', (event: MediaQueryListEvent) => {
    systemPrefersDark.value = event.matches
    applyTheme()
  })
  applyTheme()

  let toastId = 0

  // Actions
  function showToast(
    type: Toast['type'],
    title: string,
    message: string,
    duration = 3000
  ): void {
    const id = toastId++
    toasts.value.push({ id, type, title, message })

    // Automatically remove the toast after duration
    setTimeout(() => {
      removeToast(id)
    }, duration)
  }

  function removeToast(id: number): void {
    const index = toasts.value.findIndex(t => t.id === id)
    if (index !== -1) {
      toasts.value.splice(index, 1)
    }
  }

  function toggleMobileMenu(): void {
    isMobileMenuOpen.value = !isMobileMenuOpen.value
  }

  function closeMobileMenu(): void {
    isMobileMenuOpen.value = false
  }

  function toggleSidebar(): void {
    isSidebarCollapsed.value = !isSidebarCollapsed.value
  }

  function toggleUserMenu(): void {
    showUserMenu.value = !showUserMenu.value
  }

  function closeUserMenu(): void {
    showUserMenu.value = false
  }

  function setEditingTrade(trade: Trade | null): void {
    editingTrade.value = trade
  }

  function setThemePreference(preference: ThemePreference): void {
    themePreference.value = preference
    try {
      localStorage.setItem(THEME_STORAGE_KEY, preference)
    } catch {
      // Not persisted; the choice still applies for this session
    }
    applyTheme()
  }

  function cycleTheme(): void {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(themePreference.value) + 1) % THEME_ORDER.length]
    setThemePreference(next ?? 'system')
  }

  return {
    // State
    toasts,
    isMobileMenuOpen,
    showUserMenu,
    isSidebarCollapsed,
    editingTrade,
    themePreference,
    resolvedTheme,

    // Actions
    showToast,
    removeToast,
    toggleMobileMenu,
    closeMobileMenu,
    toggleSidebar,
    toggleUserMenu,
    closeUserMenu,
    setEditingTrade,
    setThemePreference,
    cycleTheme
  }
})
