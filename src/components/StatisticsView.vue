<template>
  <div class="statistics-view">
    <div class="stats-header page-header">
      <div class="page-title">
        <h1>Statistics</h1>
        <p>Closed trades only, dated by exit. Open positions count once they close.</p>
      </div>
      <div class="stats-controls">
        <YearSelector
          v-if="availableYears.length > 0"
          :selected-year="selectedYear"
          :available-years="availableYears"
          @year-change="onYearChange"
        />
      </div>
    </div>

    <!-- Loading State -->
    <LoadingSpinner
      v-if="isLoading"
      message="Loading advanced statistics..."
      size="large"
      full-height
    />

    <!-- Error State -->
    <div v-else-if="error" class="error-state">
      <EmptyState
        icon=""
        title="Error Loading Statistics"
        :message="error"
        action-text="Try Again"
        :action-handler="retryLoad"
      />
    </div>

    <!-- Statistics Content -->
    <div v-else-if="!isLoading && trades.length > 0" class="stats-content">
      <!-- Tab Navigation -->
      <div class="tab-navigation" role="tablist" aria-label="Statistics views">
        <button
          v-for="tab in coreTabs"
          :key="tab.id"
          role="tab"
          class="tab-button"
          :class="{ active: activeTab === tab.id }"
          :aria-selected="activeTab === tab.id"
          @click="activeTab = tab.id"
        >
          <span class="tab-label">{{ tab.label }}</span>
        </button>
      </div>

      <div v-if="activeDeepTab" class="deep-heading">
        <button type="button" class="btn-secondary" @click="activeTab = 'returns'">
          ← Back to overview
        </button>
        <div>
          <h2>{{ activeDeepTab.label }}</h2>
          <p>{{ activeDeepTab.description }}</p>
        </div>
      </div>

      <!-- Tab Content -->
      <div class="tab-content">
        <!-- Symbol Performance Tab -->
        <div v-if="activeTab === 'symbols'" class="tab-panel">
          <section class="stats-section">
            <h3>Symbol Performance Analysis</h3>

            <!-- Top 10 Symbol Performance Chart -->
            <div class="top-symbols-chart">
              <h4>Top 10 Symbol Performance by Total P&L</h4>
              <HorizontalBarChart
                :data="symbolChartData"
                :show-rank="true"
                :value-formatter="formatCurrency"
                no-data-message="No symbol data available for the selected year"
              />
            </div>

            <!-- Symbol Performance Table -->
            <div class="symbol-analysis">
              <!-- Mobile Card View -->
              <div class="mobile-only">
                <SymbolCards
                  :symbols="symbolPerformance"
                  no-data-message="No symbol data available for the selected year"
                />
              </div>

              <!-- Desktop Table View -->
              <div class="symbol-table desktop-only">
                <table>
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Trades</th>
                      <th>Win Rate</th>
                      <th>Avg P&L</th>
                      <th>Total P&L</th>
                      <th>Risk-Reward</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="symbol in symbolPerformance" :key="symbol.name">
                      <td>{{ symbol.name }}</td>
                      <td>{{ symbol.tradeCount }}</td>
                      <td>{{ formatPercentage(symbol.winRate) }}%</td>
                      <td :class="getPerformanceClass(symbol.avgPnL)">
                        {{ formatCurrency(symbol.avgPnL) }}
                      </td>
                      <td :class="getPerformanceClass(symbol.totalPnL)">
                        {{ formatCurrency(symbol.totalPnL) }}
                      </td>
                      <td>{{ formatNumber(symbol.riskReward, 2) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <!-- Symbol Drawdown Deep Dive -->
          <section class="stats-section">
            <h3>Symbol Drawdown Deep Dive</h3>
            <SymbolDrawdownDeepDive :metrics="symbolDrawdownMetrics" />
          </section>
        </div>

        <!-- Streaks Tab -->
        <div v-if="activeTab === 'streaks'" class="tab-panel">
          <section class="stats-section">
            <h3>Winning & Losing Streak Analysis</h3>
            <StreakMetrics
              :global-metrics="globalStreakMetrics"
              :symbol-metrics="symbolStreakMetrics"
              :strategy-metrics="strategyStreakMetrics"
            />
          </section>
        </div>

        <!-- Time Analysis Tab -->
        <div v-if="activeTab === 'time'" class="tab-panel">
          <section class="stats-section">
            <h3>Time-based Performance Analysis</h3>

            <div class="time-analysis">
              <div class="time-performance">
                <h4>Day of Week Performance</h4>
                <HorizontalBarChart
                  :data="dayChartData"
                  :value-formatter="formatCurrency"
                  no-data-message="No day of week data available for the selected year"
                />
              </div>

              <div class="time-performance">
                <h4>Monthly Trend</h4>
                <HorizontalBarChart
                  :data="monthChartData"
                  :value-formatter="formatCurrency"
                  no-data-message="No monthly data available for the selected year"
                />
              </div>
            </div>

            <div class="stats-section" style="margin-top: 2rem; padding: 0;">
              <TradeDistributionHeatmap :trades="trades" />
            </div>

            <!-- Weekly Performance Analysis -->
            <WeeklyBreakdown
              v-if="availableYears.length > 0"
              :weekly-data="weeklyData"
              :selected-month="selectedMonth"
              :selected-year="selectedYear"
              :available-months="availableMonths"
              :available-years="availableYears"
              :is-loading="isLoadingWeekly"
              :error="weeklyError"
              :on-retry="retryWeekly"
              @month-change="onMonthChange"
            />
          </section>
        </div>

        <!-- Strategy Tab -->
        <div v-if="activeTab === 'strategy'" class="tab-panel">
          <section class="stats-section">
            <h3>Strategy Performance Analysis</h3>
            <StrategyPerformance
              :strategies="strategyPerformance"
              no-data-message="No strategy data available. Existing trades don't have strategy information. New trades will include strategy analysis."
            />
          </section>
        </div>

        <!-- Risk Analysis Tab -->
        <div v-if="activeTab === 'risk'" class="tab-panel">
          <section class="stats-section">
            <h3>Risk & Drawdown Analysis</h3>
            <DrawdownAnalysis
              :metrics="drawdownMetrics"
              :periods="drawdownPeriods"
              :chart-data="drawdownChartData"
              no-data-message="No drawdown data available for the selected year"
            />
          </section>

          <section class="stats-section">
            <h3>P&L Distribution Analysis</h3>
            <PnLHistogram :trades="trades" />
          </section>
        </div>

        <!-- Patterns Tab -->
        <div v-if="activeTab === 'patterns'" class="tab-panel">
          <section class="stats-section">
            <h3>Trading Patterns & Hold Time</h3>
            <HoldTimeDistribution :trades="trades" />
          </section>
        </div>

        <!-- Efficiency Tab -->
        <div v-if="activeTab === 'efficiency'" class="tab-panel">
          <section class="stats-section">
            <h3>Trading Efficiency Metrics</h3>
            <TradingEfficiencyMetrics :trades="trades" />
          </section>
        </div>

        <!-- Sequences Tab -->
        <div v-if="activeTab === 'sequences'" class="tab-panel">
          <TradeSequenceAnalytics />
        </div>

        <!-- Cohort Tab -->
        <div v-if="activeTab === 'cohort'" class="tab-panel">
          <CohortAnalytics />
        </div>

        <!-- Drift Detection Tab -->
        <div v-if="activeTab === 'drift'" class="tab-panel">
          <EquityDriftAnalytics />
        </div>

        <!-- Notes NLP Tab -->
        <div v-if="activeTab === 'notes'" class="tab-panel">
          <TradeNotesNLP />
        </div>

        <!-- Monthly Returns Heatmap Tab -->
        <div v-if="activeTab === 'returns'" class="tab-panel">
          <section class="stats-section">
            <YearlyPnLOverview />
            <MonthlyReturnHeatmap :trades="trades" />
          </section>
        </div>

        <!-- Psychology Analytics Tab -->
        <div v-if="activeTab === 'psychology'" class="tab-panel">
          <PsychologyAnalytics :trades="trades" />
        </div>

        <div v-if="activeTab === 'stress-test'" class="tab-panel">
          <EquityStressTest :trades="trades" />
        </div>
      </div>

      <section class="deep-section" aria-labelledby="deep-title">
        <h2 id="deep-title">
          Deeper analysis
        </h2>
        <p class="deep-caption">
          Each one opens on its own and has its own link.
        </p>
        <div class="deep-grid">
          <button
            v-for="tab in deepTabs"
            :key="tab.id"
            type="button"
            class="deep-card"
            :class="{ active: activeTab === tab.id }"
            :aria-pressed="activeTab === tab.id"
            @click="activeTab = tab.id; scrollToTop()"
          >
            <span class="deep-card-title">{{ tab.label }}</span>
            <span class="deep-card-text">{{ tab.description }}</span>
            <span class="deep-card-link">{{ activeTab === tab.id ? 'Showing above' : 'Open →' }}</span>
          </button>
        </div>
      </section>
    </div>

    <!-- Empty State -->
    <EmptyState
      v-else-if="!isLoading && trades.length === 0"
      icon=""
      title="No trading data available"
      message="Start logging trades to see advanced statistics and analytics"
      :full-height="true"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, provide } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { tradeService } from '@/firebase/tradeService'
import LoadingSpinner from './ui/LoadingSpinner.vue'
import EmptyState from './ui/EmptyState.vue'
import YearSelector from './dashboard/YearSelector.vue'
import WeeklyBreakdown from './dashboard/WeeklyBreakdown.vue'
import HorizontalBarChart from './charts/HorizontalBarChart.vue'
import SymbolCards from './charts/SymbolCards.vue'
import StrategyPerformance from './charts/StrategyPerformance.vue'
import DrawdownAnalysis from './charts/DrawdownAnalysis.vue'
import PnLHistogram from './charts/PnLHistogram.vue'
import HoldTimeDistribution from './charts/HoldTimeDistribution.vue'
import TradingEfficiencyMetrics from './charts/TradingEfficiencyMetrics.vue'
import StreakMetrics from './charts/StreakMetrics.vue'
import SymbolDrawdownDeepDive from './charts/SymbolDrawdownDeepDive.vue'
import TradeSequenceAnalytics from './analytics/TradeSequenceAnalytics.vue'
import CohortAnalytics from './analytics/CohortAnalytics.vue'
import EquityDriftAnalytics from './analytics/EquityDriftAnalytics.vue'
import TradeNotesNLP from './analytics/TradeNotesNLP.vue'
import MonthlyReturnHeatmap from './charts/MonthlyReturnHeatmap.vue'
import YearlyPnLOverview from './charts/YearlyPnLOverview.vue'
import TradeDistributionHeatmap from './analytics/TradeDistributionHeatmap.vue'
import PsychologyAnalytics from './analytics/PsychologyAnalytics.vue'
import EquityStressTest from './analytics/EquityStressTest.vue'
import { useDashboardStats } from '@/composables/useDashboardStats'
import { useSymbolPerformance } from '@/composables/useSymbolPerformance'
import { useTimeAnalysis } from '@/composables/useTimeAnalysis'
import { useStrategyAnalysis } from '@/composables/useStrategyAnalysis'
import { useDrawdownAnalysis } from '@/composables/useDrawdownAnalysis'
import { useStreakAnalysis } from '@/composables/useStreakAnalysis'
import { useSymbolDrawdown } from '@/composables/useSymbolDrawdown'

// Reactive data
const isLoading = ref(false)
const error = ref(null)
const trades = ref([])
const selectedYear = ref(new Date().getFullYear())
const availableYears = ref([])
const route = useRoute()
const router = useRouter()
const tabIds = () => tabs.map(t => t.id)
const activeTab = ref(typeof route.query.view === 'string' ? route.query.view : 'returns')
// Each view has its own link (/statistics?view=cohort), so it can be bookmarked and shared
watch(activeTab, (view) => {
  router.replace({ query: { ...route.query, view: view === 'returns' ? undefined : view } })
})

// Tab configuration
const tabs = [
  { id: 'returns', label: 'Returns', icon: '' },
  { id: 'symbols', label: 'Symbols', icon: '' },
  { id: 'streaks', label: 'Streaks', icon: '' },
  { id: 'time', label: 'Time Analysis', icon: '' },
  { id: 'strategy', label: 'Strategy', icon: '' },
  { id: 'risk', label: 'Risk', icon: '' },
  { id: 'patterns', label: 'Patterns', icon: '' },
  { id: 'efficiency', label: 'Efficiency', icon: '' },
  { id: 'sequences', label: 'Trade sequence', deep: true, description: 'Does a loss make the next trade more likely to lose? Win/loss chains in order.' },
  { id: 'cohort', label: 'Cohorts', deep: true, description: 'Trades grouped by the month you opened them, followed over time.' },
  { id: 'drift', label: 'Equity drift', deep: true, description: 'Gap between your real equity curve and the expected one.' },
  { id: 'notes', label: 'Notes & mindset', deep: true, description: 'Words in your notes that come before winning and losing trades.' },
  { id: 'psychology', label: 'Psychology', deep: true, description: 'How confidence and mindset line up with results.' },
  { id: 'stress-test', label: 'Equity stress test', deep: true, description: 'How deep a run of losses your equity can take, from reshuffles of your trades.' }
]
const coreTabs = tabs.filter(t => !t.deep)
const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })
const deepTabs = tabs.filter(t => t.deep)
const activeDeepTab = computed(() => deepTabs.find(t => t.id === activeTab.value) || null)
if (!tabIds().includes(activeTab.value)) activeTab.value = 'returns'

import { useProfiles } from '@/composables/useProfiles'

const { currencySymbol } = useProfiles()

// Formatting functions
const formatCurrency = (amount) => {
  const currencyMap = {
    '₹': 'INR',
    '$': 'USD',
    '€': 'EUR',
    '£': 'GBP',
    '¥': 'JPY'
  }
  const currency = currencyMap[currencySymbol.value] || 'INR'

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount)
}

const formatNumber = (number, decimals = 0) => {
  return Number(number).toFixed(decimals)
}

const formatPercentage = (percentage) => {
  return Number(percentage).toFixed(1)
}

// Initialize composables for data analysis
const { symbolPerformance, top10Symbols } = useSymbolPerformance(trades)
const { dayOfWeekPerformance, monthlyTrend } = useTimeAnalysis(trades)
const { strategyPerformance } = useStrategyAnalysis(trades)
const { drawdownMetrics, drawdownPeriods, drawdownChartData } = useDrawdownAnalysis(trades)
const { globalStreakMetrics, symbolStreakMetrics, strategyStreakMetrics } = useStreakAnalysis(trades)
const { symbolDrawdownMetrics } = useSymbolDrawdown(trades)

// Provide formatting functions to child components
provide('formatCurrency', formatCurrency)
provide('formatNumber', formatNumber)
provide('formatPercentage', formatPercentage)

// Weekly breakdown data from useDashboardStats
const {
  weeklyData,
  selectedMonth,
  availableMonths,
  isLoadingWeekly,
  weeklyError,
  onMonthChange,
  onYearChange: onDashboardYearChange,
  retryWeekly,
  initializeDashboard
} = useDashboardStats()

// Load trades data
const loadTrades = async() => {
  isLoading.value = true
  error.value = null

  try {
    // Load trades only for the selected year
    const yearTrades = await tradeService.getTradesByYear(selectedYear.value)
    trades.value = yearTrades
  } catch (err) {
    error.value = err.message || 'Failed to load trades'
  } finally {
    isLoading.value = false
  }
}

// Separate function to load available years efficiently
const loadAvailableYears = async() => {
  try {
    const years = await tradeService.getAvailableYears()
    availableYears.value = years

    // If current selected year is not available, set to the most recent year
    if (years.length > 0 && !years.includes(selectedYear.value)) {
      selectedYear.value = years[0]
    }
  } catch (err) {
    error.value = err.message || 'Failed to load available years'
    // Fallback to current year if there's an error
    availableYears.value = [new Date().getFullYear()]
  }
}

// Transform data for chart components
const symbolChartData = computed(() => {
  return top10Symbols.value.map(symbol => ({
    id: symbol.name,
    name: symbol.name,
    value: symbol.totalPnL,
    subtitle: `(${symbol.tradeCount} trades)`,
    tooltip: `${symbol.name}: Total P&L ${formatCurrency(symbol.totalPnL)}`
  }))
})

const dayChartData = computed(() => {
  return dayOfWeekPerformance.value.map(day => ({
    id: day.day,
    name: day.day,
    value: day.avgPnL,
    subtitle: `(${day.trades} trades)`,
    tooltip: `${day.day}: Avg P&L ${formatCurrency(day.avgPnL)} (${day.trades} trades)`
  }))
})

const monthChartData = computed(() => {
  return monthlyTrend.value.map(month => ({
    id: month.month,
    name: month.monthName,
    value: month.pnl,
    subtitle: `(${month.tradeCount || 0} trades)`,
    tooltip: `${month.monthName}: P&L ${formatCurrency(month.pnl)}`
  }))
})

// CSS class helpers
const getPerformanceClass = (value) => {
  if (value > 0) return 'positive'
  if (value < 0) return 'negative'
  return 'neutral'
}



// Event handlers
const onYearChange = (year) => {
  selectedYear.value = year
  // Sync with dashboard stats composable
  onDashboardYearChange(year)
  // Always load trades for the selected year
  loadTrades()
}

const retryLoad = async() => {
  await loadAvailableYears()
  await loadTrades()
}

// Initialize
onMounted(async() => {
  // First load available years, then load trades for selected year
  await loadAvailableYears()
  await loadTrades()
  initializeDashboard()
})
</script>

<style scoped>
.deep-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  margin-bottom: 16px;
}

.deep-heading h2 {
  margin: 0;
  font-size: 18px;
}

.deep-heading p,
.deep-caption {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--color-text-muted);
}

.deep-section {
  margin-top: 28px;
}

.deep-section h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
}

.deep-grid {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}

.deep-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 16px;
  text-align: left;
  border-radius: var(--radius-card);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
}

.deep-card:hover,
.deep-card.active {
  border-color: var(--color-focus);
  background: var(--color-surface);
}

.deep-card-title {
  font-weight: 600;
}

.deep-card-text {
  font-size: 13px;
  line-height: 1.45;
  color: var(--color-text-muted);
}

.deep-card-link {
  font-size: 13px;
  color: var(--color-accent-text);
}

.statistics-view {
  padding: 0;
  max-width: 1400px;
}

@media (min-width: 480px) {
  .statistics-view {
    padding: 0;
  }
}

.stats-header {
  margin-bottom: 20px;
}


.stats-controls {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

@media (min-width: 768px) {
  .stats-controls {
    flex-direction: row;
    align-items: center;
  }
}

.stats-content {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

@media (min-width: 768px) {
  .stats-content {
    gap: 2rem;
  }
}

/* Tab Navigation */
.tab-navigation {
  display: flex;
  background: transparent;
  border-radius: 0;
  padding: 0;
  margin-bottom: 20px;
  border: 0;
  border-bottom: 1px solid var(--color-border);
  overflow-x: auto;
  gap: 20px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

/* Hide scrollbar for mobile while maintaining functionality */
.tab-navigation::-webkit-scrollbar {
  height: 4px;
}

.tab-navigation::-webkit-scrollbar-track {
  background: transparent;
}

.tab-navigation::-webkit-scrollbar-thumb {
  background: var(--bg-cbd5e1);
  border-radius: 2px;
}

.tab-navigation::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

.tab-button {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0 2px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  border-radius: 0;
  cursor: pointer;
  transition: all 0.2s ease;
  font-weight: 500;
  color: var(--text-muted, var(--fg-6b7280));
  white-space: nowrap;
  flex-shrink: 0;
  font-size: 0.875rem;
  min-width: 44px;
  min-height: 44px;
  touch-action: manipulation;
}

.tab-button:hover {
  background: var(--bg-f8fafc);
  color: var(--text-color, var(--fg-374151));
}

.tab-button.active {
  background: transparent;
  color: var(--color-text);
  font-weight: 600;
  border-bottom-color: var(--color-focus);
}

.tab-icon {
  font-size: 1.125rem;
}

.tab-label {
  font-size: 0.875rem;
}

/* Mobile scroll hint */

@media (min-width: 768px) {
}

/* Tab Content */
.tab-content {
  min-height: 400px;
}

.tab-panel {
  animation: fadeIn 0.3s ease-in;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.stats-section {
  background: var(--bg-ffffff);
  border-radius: var(--radius-card);
  padding: 1.5rem;
  box-shadow: 0 0 0 1px var(--color-border);
  position: relative;
  overflow: hidden;
}

/* Scroll indicators for mobile tables */
.symbol-analysis::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  width: 20px;
  height: 100%;
  background: linear-gradient(to left, var(--bg-ffffff-a80), transparent);
  pointer-events: none;
  z-index: 5;
}

@media (min-width: 768px) {
  .symbol-analysis::before {
    display: none;
  }
}

.stats-section h3 {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0 0 1.5rem 0;
  color: var(--text-color, var(--fg-1f2937));
}



.strategy-analysis,
.symbol-analysis {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scroll-behavior: smooth;
  margin-top: 2rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border-color, var(--bd-e5e7eb));
}

/* Responsive visibility classes */
.mobile-only {
  display: block;
}

.desktop-only {
  display: none;
}

@media (min-width: 768px) {
  .mobile-only {
    display: none;
  }

  .desktop-only {
    display: block;
  }
}

.strategy-table,
.symbol-table {
  width: 100%;
  min-width: 600px;
  /* Ensure minimum width for mobile scrolling */
}

@media (min-width: 768px) {

  .strategy-table,
  .symbol-table {
    min-width: auto;
  }
}

.strategy-table table,
.symbol-table table {
  width: 100%;
  border-collapse: collapse;
  background: var(--bg-ffffff);
  border-radius: var(--radius-control);
  overflow: hidden;
}

.strategy-table th,
.symbol-table th,
.strategy-table td,
.symbol-table td {
  padding: 0.5rem;
  text-align: left;
  border-bottom: 1px solid var(--border-color, var(--bd-e5e7eb));
  font-size: 0.875rem;
  min-width: 80px;
}

@media (min-width: 480px) {

  .strategy-table th,
  .symbol-table th,
  .strategy-table td,
  .symbol-table td {
    padding: 0.625rem;
    font-size: 0.9rem;
  }
}

@media (min-width: 768px) {

  .strategy-table th,
  .symbol-table th,
  .strategy-table td,
  .symbol-table td {
    padding: 0.75rem;
    font-size: 1rem;
  }
}

.strategy-table th,
.symbol-table th {
  background: var(--bg-f8fafc);
  font-weight: 600;
  color: var(--text-color, var(--fg-1f2937));
  position: sticky;
  top: 0;
  z-index: 10;
}

.time-analysis {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
}

@media (min-width: 768px) {
  .time-analysis {
    gap: 2rem;
  }
}

.time-performance h4 {
  font-size: 0.95rem;
  font-weight: 600;
  margin: 0 0 1rem 0;
  line-height: 1.4;
}

@media (min-width: 480px) {
  .time-performance h4 {
    font-size: 1rem;
  }
}

/* Improve mobile readability */
@media (max-width: 480px) {
  .stats-section h3 {
    font-size: 1.125rem;
    line-height: 1.4;
  }

  .time-performance h4 {
    font-size: 0.9rem;
  }

  /* Enhanced mobile touch targets */
  .tab-button {
    min-height: 44px;
    min-width: 44px;
    touch-action: manipulation;
  }

  /* Improve mobile table scrolling */
  .strategy-analysis,
  .symbol-analysis {
    position: relative;
  }

  .strategy-analysis::after,
  .symbol-analysis::after {
    content: '→';
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--text-muted, #94a3b8);
    font-size: 1.2rem;
    pointer-events: none;
    z-index: 6;
  }

  @media (min-width: 768px) {

    .strategy-analysis::after,
    .symbol-analysis::after {
      display: none;
    }
  }
}









/* Top 10 Symbols Chart */
.top-symbols-chart {
  margin-bottom: 2rem;
}

.top-symbols-chart h4 {
  font-size: 1rem;
  font-weight: 600;
  margin: 0 0 1.5rem 0;
  color: var(--text-color, var(--fg-1f2937));
}

@media (min-width: 480px) {
  .top-symbols-chart h4 {
    font-size: 1.05rem;
  }
}

@media (min-width: 768px) {
  .top-symbols-chart h4 {
    font-size: 1.1rem;
  }
}







/* Value color classes */
.positive {
  color: var(--success-color, #10b981);
}

.negative {
  color: var(--danger-color, #ef4444);
}

.neutral {
  color: var(--text-muted, var(--fg-6b7280));
}

.excellent {
  color: var(--fg-059669);
}

.good {
  color: var(--color-profit-text);
}

.fair {
  color: #f59e0b;
}

.poor {
  color: var(--color-loss-text);
}

.error-state {
  padding: 2rem 0;
}

/* Enhanced mobile-first responsive design */
@media (max-width: 320px) {
  .statistics-view {
    padding: 0;
  }

  .stats-header {
    margin-bottom: 0.75rem;
    padding-bottom: 0.5rem;
  }


  .stats-section {
    padding: 0.75rem;
    border-radius: 0.375rem;
    margin-bottom: 0.75rem;
  }

  .stats-section h3 {
    font-size: 1rem;
    margin-bottom: 0.75rem;
  }

  /* Ultra mobile tab navigation */
  .tab-navigation {
    padding: 0.125rem;
    gap: 0.125rem;
    margin-bottom: 0.5rem;
  }

  .tab-button {
    padding: 0.5rem 0.625rem;
    font-size: 0.75rem;
    min-width: 36px;
    min-height: 36px;
  }

  .tab-icon {
    font-size: 0.875rem;
  }


  /* Optimize content spacing */
  .top-symbols-chart {
    margin-bottom: 1rem;
  }

  .top-symbols-chart h4 {
    font-size: 0.875rem;
    margin-bottom: 0.75rem;
  }

  .time-performance h4 {
    font-size: 0.8rem;
    margin-bottom: 0.5rem;
  }

  .time-analysis {
    gap: 1rem;
  }

  .stats-content {
    gap: 1rem;
  }

  /* Mobile table improvements */
  .symbol-table {
    min-width: 500px;
    /* Reduce minimum width for very small screens */
  }

  .strategy-table th,
  .symbol-table th,
  .strategy-table td,
  .symbol-table td {
    padding: 0.375rem;
    font-size: 0.75rem;
    min-width: 60px;
  }
}

/* Mobile optimizations for 320px screens continued */
@media (max-width: 320px) {

  /* Horizontal bar chart mobile optimizations */
  .top-symbols-chart {
    margin-bottom: 1.5rem;
  }

  .symbol-analysis {
    margin-top: 1.5rem;
    padding-top: 1rem;
  }

  .horizontal-bar-chart {
    padding: 0.75rem;
  }

  .chart-bars {
    gap: 0.75rem;
  }

  .symbol-bar-item {
    gap: 0.4rem;
  }

  .symbol-info {
    gap: 0.4rem;
  }

  .symbol-rank {
    width: 20px;
    height: 20px;
    font-size: 0.7rem;
  }

  .symbol-name {
    font-size: 0.85rem;
  }

  .symbol-trades {
    font-size: 0.75rem;
  }

  .bar-container {
    height: 32px;
  }

  .bar-label {
    font-size: 0.75rem;
    padding-right: 0.5rem;
  }

  /* New horizontal charts mobile optimization */
  .dow-horizontal-chart,
  .monthly-horizontal-chart {
    padding: 0.75rem;
  }

  .horizontal-chart-bars {
    gap: 0.75rem;
  }

  .day-bar-item,
  .month-bar-item {
    gap: 0.4rem;
  }

  .day-info,
  .month-info {
    gap: 0.4rem;
  }

  .day-name,
  .month-name {
    font-size: 0.85rem;
  }

  .day-trades,
  .month-trades {
    font-size: 0.75rem;
  }

  .day-bar-container,
  .month-bar-container {
    height: 32px;
  }

  .day-bar-label,
  .month-bar-label {
    font-size: 0.75rem;
    padding-right: 0.5rem;
  }
}

@media (max-width: 480px) {
  .statistics-view {
    padding: 0;
  }

  .stats-header {
    margin-bottom: 1rem;
    padding-bottom: 0.75rem;
  }


  .stats-section {
    padding: 1rem;
    margin-bottom: 1rem;
  }

  .stats-section h3 {
    font-size: 1.125rem;
    line-height: 1.4;
    margin-bottom: 1rem;
  }

  .time-performance h4 {
    font-size: 0.9rem;
    margin-bottom: 0.75rem;
  }

  /* Enhanced tab navigation for mobile */
  .tab-navigation {
    padding: 0.25rem;
    margin-bottom: 0.75rem;
    gap: 0.25rem;
    border-radius: var(--radius-control);
  }

  .tab-button {
    padding: 0.75rem 0.875rem;
    font-size: 0.8rem;
    min-width: 40px;
    min-height: 40px;
    border-radius: 0.375rem;
  }

  .tab-icon {
    font-size: 1rem;
  }

  .tab-label {
    font-size: 0.8rem;
  }

  /* Improve chart spacing */
  .top-symbols-chart {
    margin-bottom: 1.25rem;
  }

  .top-symbols-chart h4 {
    font-size: 0.95rem;
    margin-bottom: 1rem;
  }

  .time-analysis {
    gap: 1.25rem;
  }

  /* Better spacing for small screens */
  .stats-content {
    gap: 1.25rem;
  }
}

@media (max-width: 768px) {
  .statistics-view {
    padding: 0;
  }

  .stats-section {
    padding: 1.25rem;
  }

  /* Ensure charts are well-spaced on tablets */
  .chart-container {
    padding: 0 0.3rem;
  }

  /* Improve tablet experience */
  .tab-navigation {
    padding: 0.375rem;
    gap: 0.375rem;
  }

  .tab-button {
    padding: 0.75rem 1rem;
    font-size: 0.875rem;
  }

  /* Better spacing for tablet */
  .stats-content {
    gap: 1.75rem;
  }

  .time-analysis {
    gap: 1.75rem;
  }
}

/* Add smooth scrolling and better mobile interactions */
@media (max-width: 1024px) {
  .tab-navigation {
    scroll-snap-type: x mandatory;
  }

  .tab-button {
    scroll-snap-align: start;
  }

  /* Improve mobile card layouts */
  .mobile-only {
    display: block;
  }

  .desktop-only {
    display: none;
  }

  /* Enhanced touch feedback */
  .tab-button:active {
    transition: transform 0.1s ease;
  }
}
</style>
