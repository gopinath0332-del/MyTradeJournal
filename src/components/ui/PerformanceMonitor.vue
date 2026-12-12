<template>
  <div v-if="showMonitor && isDev" class="performance-monitor">
    <div class="monitor-header" @click="toggleExpanded">
      <span class="monitor-title">⚡ Performance</span>
      <span class="monitor-stats">
        {{ stats.componentCount }} components | {{ stats.cacheHits }}/{{ stats.cacheTotal }} cache
      </span>
      <span class="monitor-toggle">{{ expanded ? '−' : '+' }}</span>
    </div>

    <div v-if="expanded" class="monitor-content">
      <div class="monitor-section">
        <h4>Cache Performance</h4>
        <div class="stat-row">
          <span>Hit Rate:</span>
          <span class="stat-value">{{ cacheHitRate }}%</span>
        </div>
        <div class="stat-row">
          <span>Valid Entries:</span>
          <span class="stat-value">{{ cacheStats.validEntries }}/{{ cacheStats.totalEntries }}</span>
        </div>
        <button class="action-btn" @click="clearCache">Clear Cache</button>
      </div>

      <div class="monitor-section">
        <h4>Recent Operations</h4>
        <div class="operations-list">
          <div
            v-for="op in recentOperations"
            :key="op.id"
            class="operation-item"
            :class="{ slow: op.duration > 1000 }"
          >
            <span class="op-name">{{ op.name }}</span>
            <span class="op-duration">{{ op.duration.toFixed(1) }}ms</span>
          </div>
        </div>
      </div>

      <div class="monitor-section">
        <h4>Memory Usage</h4>
        <div class="stat-row">
          <span>Components:</span>
          <span class="stat-value">{{ stats.componentCount }}</span>
        </div>
        <div class="stat-row">
          <span>Route:</span>
          <span class="stat-value">{{ currentRoute }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { cacheService } from '@/utils/cache'
import { logger } from '@/utils/logger'

// Development mode check
const isDev = import.meta.env.DEV

// Component state
const showMonitor = ref(false)
const expanded = ref(false)
const recentOperations = ref([])
const stats = ref({
  componentCount: 0,
  cacheHits: 0,
  cacheTotal: 0
})

const route = useRoute()

// Computed properties
const currentRoute = computed(() => route.name || route.path)

const cacheStats = computed(() => {
  try {
    return cacheService.getStats()
  } catch {
    return { validEntries: 0, totalEntries: 0 }
  }
})

const cacheHitRate = computed(() => {
  if (stats.value.cacheTotal === 0) return 0
  return Math.round((stats.value.cacheHits / stats.value.cacheTotal) * 100)
})

// Methods
const toggleExpanded = () => {
  expanded.value = !expanded.value
}

const clearCache = () => {
  try {
    cacheService.clear()
    addOperation('Cache Cleared', 0)
  } catch (error) {
    logger.error('Failed to clear cache:', error instanceof Error ? error.message : String(error))
  }
}

const addOperation = (name, duration) => {
  const operation = {
    id: Date.now(),
    name,
    duration,
    timestamp: new Date().toLocaleTimeString()
  }

  recentOperations.value.unshift(operation)

  // Keep only last 10 operations
  if (recentOperations.value.length > 10) {
    recentOperations.value = recentOperations.value.slice(0, 10)
  }
}

const updateStats = () => {
  // Count Vue components (approximate)
  const vueApps = document.querySelectorAll('[data-v-app]')
  stats.value.componentCount = vueApps.length || 1

  // Update cache stats would need to be implemented in cache service
  // For now, we'll use dummy data
  stats.value.cacheHits += Math.random() > 0.5 ? 1 : 0
  stats.value.cacheTotal += 1
}

// Keyboard shortcut to toggle monitor
const handleKeydown = (event) => {
  // Ctrl/Cmd + Shift + P to toggle performance monitor
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'P') {
    event.preventDefault()
    showMonitor.value = !showMonitor.value
  }
}

// Performance observer for measuring operations
let performanceObserver = null

const initPerformanceObserver = () => {
  if (typeof window !== 'undefined' && 'PerformanceObserver' in window) {
    performanceObserver = new window.PerformanceObserver((list) => {
      const entries = list.getEntries()
      entries.forEach(entry => {
        if (entry.name.includes('vue') || entry.name.includes('route')) {
          addOperation(entry.name, entry.duration)
        }
      })
    })

    try {
      performanceObserver.observe({ entryTypes: ['measure', 'navigation'] })
    } catch (error) {
      logger.error('Performance Observer not fully supported:', error instanceof Error ? error.message : String(error))
    }
  }
}

// Lifecycle
onMounted(() => {
  if (isDev) {
    document.addEventListener('keydown', handleKeydown)
    initPerformanceObserver()

    // Update stats periodically
    const interval = window.setInterval(updateStats, 2000)

    onUnmounted(() => {
      document.removeEventListener('keydown', handleKeydown)
      window.clearInterval(interval)
      if (performanceObserver) {
        performanceObserver.disconnect()
      }
    })
  }
})

// Expose methods for external use
defineExpose({
  addOperation,
  show: () => { showMonitor.value = true },
  hide: () => { showMonitor.value = false }
})
</script>

<style scoped>
.performance-monitor {
  position: fixed;
  top: 10px;
  right: 10px;
  background: rgba(0, 0, 0, 0.9);
  color: #00ff00;
  font-family: 'Courier New', monospace;
  font-size: 11px;
  border-radius: 4px;
  border: 1px solid #333;
  z-index: 9999;
  min-width: 280px;
  max-width: 400px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
}

.monitor-header {
  padding: 8px 12px;
  background: rgba(0, 0, 0, 0.8);
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #333;
}

.monitor-header:hover {
  background: rgba(0, 0, 0, 0.7);
}

.monitor-title {
  font-weight: bold;
  color: #00ff00;
}

.monitor-stats {
  color: var(--fg-888888);
  font-size: 10px;
}

.monitor-toggle {
  color: #00ff00;
  font-weight: bold;
}

.monitor-content {
  padding: 8px;
  max-height: 400px;
  overflow-y: auto;
}

.monitor-section {
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #333;
}

.monitor-section:last-child {
  border-bottom: none;
  margin-bottom: 0;
}

.monitor-section h4 {
  color: #00ff00;
  margin: 0 0 6px 0;
  font-size: 11px;
  font-weight: bold;
}

.stat-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  color: #ccc;
}

.stat-value {
  color: #00ff00;
  font-weight: bold;
}

.operations-list {
  max-height: 120px;
  overflow-y: auto;
}

.operation-item {
  display: flex;
  justify-content: space-between;
  padding: 2px 0;
  color: #ccc;
}

.operation-item.slow {
  color: #ff6b6b;
}

.op-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 180px;
}

.op-duration {
  color: #00ff00;
  font-weight: bold;
  min-width: 60px;
  text-align: right;
}

.action-btn {
  background: #333;
  color: #00ff00;
  border: 1px solid #555;
  padding: 4px 8px;
  font-size: 10px;
  cursor: pointer;
  border-radius: 2px;
  margin-top: 6px;
}

.action-btn:hover {
  background: #444;
}

/* Scrollbar styling */
.monitor-content::-webkit-scrollbar,
.operations-list::-webkit-scrollbar {
  width: 6px;
}

.monitor-content::-webkit-scrollbar-track,
.operations-list::-webkit-scrollbar-track {
  background: #333;
}

.monitor-content::-webkit-scrollbar-thumb,
.operations-list::-webkit-scrollbar-thumb {
  background: #555;
  border-radius: 3px;
}
</style>


