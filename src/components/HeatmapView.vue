<template>
  <div class="heatmap-view">
    <header class="page-header">
      <div class="page-title">
        <h1>Heatmap</h1>
        <p>Every trading day at a glance. Green days made money, red days lost; darker means a bigger day.</p>
      </div>
    </header>

    <YearlyPnLOverview
      v-if="availableYears.length > 0"
      :trades="allTrades"
      :is-loading="isLoadingHeatmap"
    />

    <TradingHeatmap
      v-if="availableYears.length > 0"
      :heatmap-data="heatmapData"
      :is-loading="isLoadingHeatmap"
      :error="heatmapError"
      :on-retry="retryHeatmap"
    />

    <div v-else class="no-data">
      <p>No trading data available to display heatmap</p>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import TradingHeatmap from './dashboard/TradingHeatmap.vue'
import YearlyPnLOverview from './charts/YearlyPnLOverview.vue'
import { useMultiYearHeatmap } from '../composables/useMultiYearHeatmap.js'

const {
  // State
  availableYears,
  allTrades,

  // Heatmap
  heatmapData,

  // Loading states
  isLoadingHeatmap,

  // Error states
  heatmapError,

  // Methods
  initializeHeatmap,
  retryHeatmap
} = useMultiYearHeatmap()

onMounted(() => {
  initializeHeatmap()
})

// Cleanup (if needed for any future event listeners)
onUnmounted(() => {
  // Add any cleanup logic here if needed
})
</script>

<style scoped>
.heatmap-view {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 1400px;
}

.no-data {
  text-align: center;
  color: var(--color-text-muted);
  padding: 48px 16px;
  border-radius: var(--radius-card);
  border: 1px dashed var(--color-border-strong);
}
</style>
