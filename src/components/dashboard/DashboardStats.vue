<template>
  <div class="dashboard-stats">
    <header class="page-header">
      <div class="page-title">
        <h1>{{ greeting }}</h1>
        <p>Closed trades in {{ selectedYear }}, dated by exit.</p>
      </div>
      <YearSelector
        v-if="availableYears.length > 0"
        :selected-year="selectedYear"
        :available-years="availableYears"
        @year-change="onYearChange"
      />
      <RouterLink to="/trade" class="btn-primary">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          aria-hidden="true"
        ><path d="M12 5v14M5 12h14" /></svg>
        Log trade
      </RouterLink>
    </header>

    <!-- Trade Counter (Crypto profiles only) -->
    <TradeCounter ref="tradeCounterRef" />

    <StatsGrid
      :stats="stats"
      :is-loading="isLoadingStats"
      :error="statsError"
      :on-retry="retryStats"
    />

    <EquityCurve
      :equity-data="displayedEquityData"
      :is-loading="isLoadingEquityCurve"
      :selected-equity-scope="selectedEquityScope"
      :selected-equity-month="selectedEquityMonth"
      :available-months="availableEquityMonths"
      :selected-year="selectedYear"
      :title="equityCurveTitle"
      :empty-message="equityCurveEmptyMessage"
      @scope-change="onEquityScopeChange"
      @month-change="onEquityMonthChange"
    />

    <SymbolPieChart
      v-if="availableYears.length > 0"
      :trades="currentYearTrades"
      :selected-year="selectedYear"
      :is-loading="isLoadingStats"
      :error="statsError"
      :on-retry="retryStats"
      @month-change="onPieChartMonthChange"
    />

    <YearlyPnLOverview v-if="availableYears.length > 0" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '@/stores'
import StatsGrid from './StatsGrid.vue'
import EquityCurve from './EquityCurve.vue'
import YearSelector from './YearSelector.vue'
import SymbolPieChart from './SymbolPieChart.vue'
import TradeCounter from './TradeCounter.vue'
import YearlyPnLOverview from '../charts/YearlyPnLOverview.vue'
import { useDashboardStats } from '../../composables/useDashboardStats.ts'

const tradeCounterRef = ref(null)

const authStore = useAuthStore()
const greeting = computed(() => {
  const hour = new Date().getHours()
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const first = authStore.user?.displayName?.split(' ')[0]
  return first ? `${part}, ${first}` : part
})

const {
  // State
  stats,
  selectedYear,
  availableYears,
  currentYearTrades,

  // Equity curve
  displayedEquityData,
  selectedEquityScope,
  selectedEquityMonth,
  availableEquityMonths,
  equityCurveEmptyMessage,
  equityCurveTitle,

  // Loading states
  isLoadingStats,
  isLoadingEquityCurve,

  // Error states
  statsError,

  // Methods
  initializeDashboard,
  onYearChange,
  onEquityMonthChange,
  onEquityScopeChange,
  retryStats
} = useDashboardStats()

// Handle pie chart month change
const onPieChartMonthChange = (_month) => {
  // This could be used to sync with other components if needed
  // For now, the pie chart manages its own month selection independently
  // Future: Could sync this with other dashboard components if needed
}

onMounted(() => {
  initializeDashboard()
})

// Cleanup (if needed for any future event listeners)
onUnmounted(() => {
  // Add any cleanup logic here if needed
})
</script>

<style scoped>
.dashboard-stats {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 1400px;
}
</style>
