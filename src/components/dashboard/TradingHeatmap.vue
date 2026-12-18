<template>
  <div class="heatmap-section">
    <div class="heatmap-header">
      <h3>Trading Activity Heatmap</h3>
      <span v-if="availableYears.length > 0" class="heatmap-years">
        {{ availableYears.length > 1 ? `${Math.min(...availableYears)} - ${Math.max(...availableYears)}` : availableYears[0] }}
      </span>
    </div>

    <LoadingSpinner
      v-if="isLoading"
      message="Loading heatmap data..."
      size="large"
      full-height
    />

    <div v-else-if="error" class="error-state">
      <p>{{ error }}</p>
      <button class="retry-button" @click="onRetry">Retry</button>
    </div>

    <EmptyState
      v-else-if="heatmapData.length === 0"
      icon=""
      title="No heatmap data"
      message="Start logging trades to see your trading activity pattern"
      :full-height="true"
    />

    <div v-else ref="scroller" class="heatmap-container">
      <!-- Display each year's data -->
      <div v-for="yearData in heatmapData" :key="yearData.year" class="year-section">
        <div class="year-header">
          <h4>{{ yearData.year }}</h4>
        </div>

        <div class="heatmap-months">
          <div v-for="monthData in yearData.months" :key="`${yearData.year}-${monthData.month}`" class="month-grid">
            <div class="month-label" :class="{ 'has-trades': hasTradesInMonth(monthData) }">
              {{ monthData.monthName.slice(0, 3) }}
            </div>
            <div class="month-calendar">
              <div v-for="(week, weekIndex) in monthData.weeks" :key="weekIndex" class="week-row">
                <div
                  v-for="(day, dayIndex) in week"
                  :key="dayIndex"
                  class="day-cell"
                  :class="{
                    'has-trades': day && day.tradeCount > 0,
                    'profit': day && day.pnl > 0,
                    'loss': day && day.pnl < 0,
                    'neutral': day && day.pnl === 0 && day.tradeCount > 0,
                    'no-trade': !day || day.tradeCount === 0,
                    [`intensity-${day?.intensity || 0}`]: day
                  }"
                  @mouseenter="showTooltip($event, day)"
                  @mouseleave="hideTooltip"
                >
                  <span v-if="day && day.tradeCount > 0" class="trade-indicator">{{ day.tradeCount }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="heatmap-legend" aria-label="Legend: red squares lost money, green made money; darker or brighter means a bigger day">
        <span class="legend-label">Loss</span>
        <div class="legend-levels" aria-hidden="true">
          <div class="legend-cell loss-4" />
          <div class="legend-cell loss-3" />
          <div class="legend-cell loss-2" />
          <div class="legend-cell loss-1" />
          <div class="legend-cell no-trade" />
          <div class="legend-cell intensity-1" />
          <div class="legend-cell intensity-2" />
          <div class="legend-cell intensity-3" />
          <div class="legend-cell intensity-4" />
        </div>
        <span class="legend-label">Profit</span>
        <span class="legend-label legend-note">Grey: no trades</span>
      </div>
    </div>

    <!-- Custom Tooltip -->
    <div
      v-if="tooltip.visible"
      class="custom-tooltip"
      :class="{
        'profit-tooltip': tooltip.data?.pnl > 0,
        'loss-tooltip': tooltip.data?.pnl < 0,
        'neutral-tooltip': tooltip.data?.pnl === 0 && tooltip.data?.tradeCount > 0,
        'no-trade-tooltip': !tooltip.data || tooltip.data?.tradeCount === 0
      }"
      :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }"
    >
      <div v-if="tooltip.data && tooltip.data.tradeCount > 0" class="tooltip-content">
        <div class="tooltip-date">{{ formatDate(tooltip.data.date) }}</div>
        <div
          class="tooltip-pnl"
          :class="{
            'profit-text': tooltip.data.pnl > 0,
            'loss-text': tooltip.data.pnl < 0,
            'neutral-text': tooltip.data.pnl === 0
          }"
        >
          {{ tooltip.data.pnl >= 0 ? '+' : '' }}{{ currencySymbol }}{{ formatCurrency(tooltip.data.pnl) }}
        </div>
        <div class="tooltip-trades">{{ tooltip.data.tradeCount }} trade{{ tooltip.data.tradeCount !== 1 ? 's' : '' }}</div>
      </div>
      <div v-else class="tooltip-content">
        <div class="tooltip-date">{{ tooltip.data ? formatDate(tooltip.data.date) : 'No date' }}</div>
        <div class="tooltip-no-trades">No trades</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import LoadingSpinner from '../ui/LoadingSpinner.vue'
import EmptyState from '../ui/EmptyState.vue'
import { useProfiles } from '@/composables/useProfiles'

const { currencySymbol } = useProfiles()

// Props
const props = defineProps({
  heatmapData: {
    type: Array,
    default: () => []
  },
  isLoading: {
    type: Boolean,
    default: false
  },
  error: {
    type: String,
    default: null
  },
  onRetry: {
    type: Function,
    default: () => {}
  }
})

// Open scrolled to the latest months: recent trades matter most, and January would otherwise fill the view
const scroller = ref(null)
watch(() => [props.heatmapData, props.isLoading], async() => {
  await nextTick()
  if (scroller.value) scroller.value.scrollLeft = scroller.value.scrollWidth
}, { immediate: true })

// Extract available years from heatmap data
const availableYears = computed(() => {
  return props.heatmapData.map(yearData => yearData.year).sort((a, b) => b - a)
})

// Tooltip state
const tooltip = ref({
  visible: false,
  x: 0,
  y: 0,
  data: null
})

// Helper functions for heatmap
const formatDate = (dateString) => {
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

const formatCurrency = (amount) => {
  return Math.abs(amount).toLocaleString('en-IN')
}

// Check if a month has any trades
const hasTradesInMonth = (monthData) => {
  if (!monthData || !monthData.weeks || !Array.isArray(monthData.weeks)) {
    return false
  }
  return monthData.weeks.some(week =>
    week && Array.isArray(week) && week.some(day => day && day.tradeCount > 0)
  )
}

// Tooltip functions
const showTooltip = (event, day) => {
  // Use mouse position directly for better positioning
  tooltip.value = {
    visible: true,
    x: event.clientX + 16, // 16px to the right of cursor
    y: event.clientY - 16, // 16px above the cursor
    data: day || {
      date: new Date().toISOString().split('T')[0],
      tradeCount: 0,
      pnl: 0
    }
  }
}

const hideTooltip = () => {
  tooltip.value.visible = false
}
</script>

<style scoped>
/* GitHub-style Heatmap */
.heatmap-section {
  margin: 2rem 0;
  padding: 1.5rem;
  background: var(--bg-ffffff);
  border-radius: var(--radius-card);
  border: 1px solid var(--bd-e5e7eb);
}

.heatmap-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.heatmap-header h3 {
  margin: 0;
  font-size: 1.25rem;
  color: var(--fg-374151);
  font-weight: 600;
}

.heatmap-year {
  font-size: 1rem;
  color: var(--fg-6b7280);
  font-weight: 500;
}

.heatmap-years {
  font-size: 1rem;
  color: var(--fg-6b7280);
  font-weight: 500;
}

.loading-state, .error-state {
  text-align: center;
  padding: 2rem;
  color: var(--fg-6b7280);
}

.error-state {
  color: var(--color-loss-text);
}

.retry-button {
  margin-top: 1rem;
  padding: 0.5rem 1rem;
  background-color: var(--color-accent);
  color: white;
  border: none;
  border-radius: var(--radius-control);
  cursor: pointer;
  font-size: 0.875rem;
}

.retry-button:hover {
  background-color: var(--color-accent);
}

.year-section {
  margin-bottom: 3rem;
}

.year-header {
  margin-bottom: 1rem;
  text-align: center;
}

.year-header h4 {
  margin: 0;
  font-size: 1.125rem;
  color: var(--fg-374151);
  font-weight: 600;
  padding: 0.5rem;
  background-color: var(--bg-f9fafb);
  border: 1px solid var(--bd-e5e7eb);
  border-radius: 6px;
  display: inline-block;
}

.heatmap-container {
  overflow-x: auto;
}

.heatmap-months {
  display: flex;
  gap: 12px;
  min-width: fit-content;
}

.month-grid {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.month-label {
  font-size: 11px;
  color: #d1d5db;
  margin-bottom: 4px;
  min-width: 40px;
  text-align: center;
  font-weight: 500;
}

.month-label.has-trades {
  color: var(--fg-6b7280);
  font-weight: 600;
}

.month-calendar {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.week-row {
  display: flex;
  gap: 3px;
}

.day-cell {
  width: 11px;
  height: 11px;
  border-radius: 2px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 6px;
  font-weight: bold;
  position: relative;
}

.day-cell:hover {
  border: 1px solid #64748b;
  z-index: 10;
}

/* Base colors */
.day-cell.no-trade {
  background-color: var(--bg-ebedf0);
}

/* Profit intensity levels */
.day-cell.profit.intensity-1 {
  background-color: #c6e48b;
  color: var(--fg-1f2937);
}

.day-cell.profit.intensity-2 {
  background-color: #7bc96f;
  color: white;
}

.day-cell.profit.intensity-3 {
  background-color: #239a3b;
  color: white;
}

.day-cell.profit.intensity-4 {
  background-color: #196127;
  color: white;
}

/* Loss intensity levels */
.day-cell.loss.intensity-1 {
  background-color: var(--bg-fecaca);
  color: var(--fg-1f2937);
}

.day-cell.loss.intensity-2 {
  background-color: var(--bg-fca5a5);
  color: var(--fg-1f2937);
}

.day-cell.loss.intensity-3 {
  background-color: #ef4444;
  color: white;
}

.day-cell.loss.intensity-4 {
  background-color: #dc2626;
  color: white;
}

/* Neutral (breakeven) */
.day-cell.neutral {
  background-color: var(--bg-d1d5db);
  color: var(--fg-374151);
}

.trade-indicator {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 5px;
  font-weight: 900;
  opacity: 0.8;
}

/* Legend */
.heatmap-legend {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 1rem;
  font-size: 11px;
  color: var(--fg-6b7280);
}

.legend-levels {
  display: flex;
  gap: 3px;
}

.legend-cell {
  width: 11px;
  height: 11px;
  border-radius: 2px;
}

.legend-cell.no-trade {
  background-color: var(--bg-ebedf0);
}

.legend-cell.intensity-1 {
  background-color: #c6e48b;
}

.legend-cell.intensity-2 {
  background-color: #7bc96f;
}

.legend-cell.intensity-3 {
  background-color: #239a3b;
}

.legend-cell.intensity-4 {
  background-color: #196127;
}

/* Dark theme: scales run from dim to bright so "more" stays more visible */
:root[data-theme='dark'] .day-cell.profit.intensity-1,
:root[data-theme='dark'] .legend-cell.intensity-1 {
  background-color: #0e4429;
}

:root[data-theme='dark'] .day-cell.profit.intensity-2,
:root[data-theme='dark'] .legend-cell.intensity-2 {
  background-color: #006d32;
}

:root[data-theme='dark'] .day-cell.profit.intensity-3,
:root[data-theme='dark'] .legend-cell.intensity-3 {
  background-color: #26a641;
}

:root[data-theme='dark'] .day-cell.profit.intensity-4,
:root[data-theme='dark'] .legend-cell.intensity-4 {
  background-color: #39d353;
}

.legend-cell.loss-1 { background-color: var(--bg-fecaca); }
.legend-cell.loss-2 { background-color: var(--bg-fca5a5); }
.legend-cell.loss-3 { background-color: #ef4444; }
.legend-cell.loss-4 { background-color: #dc2626; }

.legend-note {
  margin-left: 12px;
}

:root[data-theme='dark'] .legend-cell.loss-1 { background-color: #4c1d1d; }
:root[data-theme='dark'] .legend-cell.loss-2 { background-color: #7f1d1d; }
:root[data-theme='dark'] .legend-cell.loss-3 { background-color: #dc2626; }
:root[data-theme='dark'] .legend-cell.loss-4 { background-color: #ef4444; }

:root[data-theme='dark'] .day-cell.loss.intensity-1 {
  background-color: #4c1d1d;
}

:root[data-theme='dark'] .day-cell.loss.intensity-2 {
  background-color: #7f1d1d;
}

:root[data-theme='dark'] .day-cell.loss.intensity-3 {
  background-color: #dc2626;
}

:root[data-theme='dark'] .day-cell.loss.intensity-4 {
  background-color: #ef4444;
}

.legend-label {
  margin: 0 4px;
  font-size: 11px;
  color: var(--fg-6b7280);
}

/* Custom Tooltip */
.custom-tooltip {
  position: fixed;
  z-index: 9999;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  pointer-events: none;
  border: 1px solid;
  max-width: 200px;
  white-space: nowrap;
  opacity: 1;
  transition: opacity 0.2s ease;
}

/* Tooltip colors based on P&L */
.profit-tooltip {
  background-color: var(--bg-dcfce7);
  border-color: #10b981;
  color: var(--fg-166534);
}

.loss-tooltip {
  background-color: var(--bg-fef2f2);
  border-color: #ef4444;
  color: var(--fg-991b1b);
}

.neutral-tooltip {
  background-color: var(--bg-f3f4f6);
  border-color: #64748b;
  color: var(--fg-374151);
}

.no-trade-tooltip {
  background-color: var(--bg-f9fafb);
  border-color: var(--bd-d1d5db);
  color: var(--fg-6b7280);
}

.tooltip-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tooltip-date {
  font-weight: 600;
  font-size: 11px;
}

.tooltip-pnl {
  font-weight: 700;
  font-size: 13px;
}

.profit-text {
  color: var(--color-profit-text);
}

.loss-text {
  color: var(--color-loss-text);
}

.neutral-text {
  color: var(--fg-6b7280);
}

.tooltip-trades {
  font-size: 10px;
  opacity: 0.8;
}

.tooltip-no-trades {
  font-size: 11px;
  opacity: 0.7;
  font-style: italic;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .heatmap-months {
    gap: 2px;
  }

  .month-calendar {
    gap: 2px;
  }

  .week-row {
    gap: 2px;
  }

  .day-cell {
    width: 9px;
    height: 9px;
  }

  .legend-cell {
    width: 9px;
    height: 9px;
  }
}
</style>
