<template>
  <div class="calendar-view">
    <div class="calendar-header">
      <h2><span class="calendar-title-icon">▦</span> Calendar</h2>
      <div class="calendar-toolbar">
        <label class="account-select">
          <span class="sr-only">Account scope</span>
          <select v-model="selectedProfileId" :disabled="isLoading" @change="handleProfileSelection">
            <option value="active">Current account</option>
            <option value="all" :disabled="hasMixedCurrencies">All accounts</option>
            <option v-for="profile in activeProfiles" :key="profile.id" :value="profile.id">
              {{ profile.name }}
            </option>
          </select>
        </label>

        <div class="range-switch" role="group" aria-label="Calendar date range">
          <button
            v-for="range in dateRanges"
            :key="range.value"
            type="button"
            :class="{ active: selectedRange === range.value }"
            :aria-pressed="selectedRange === range.value"
            @click="selectedRange = range.value"
          >
            {{ range.label }}
          </button>
        </div>

        <button
          type="button"
          class="filter-toggle"
          :class="{ active: isFilterPanelOpen }"
          :aria-expanded="isFilterPanelOpen"
          @click="isFilterPanelOpen = !isFilterPanelOpen"
        >
          <span aria-hidden="true">☷</span>
          Filters
          <span v-if="activeFilterCount" class="filter-count">{{ activeFilterCount }}</span>
        </button>

        <div class="month-navigation">
          <button
            class="month-nav-button"
            type="button"
            aria-label="Previous month"
            :disabled="isLoading"
            @click="goToPreviousMonth(accountProfileFilter)"
          >
            ‹
          </button>
          <span class="current-month">{{ currentMonthName }} {{ currentYear }}</span>
          <button
            class="month-nav-button"
            type="button"
            aria-label="Next month"
            :disabled="isLoading"
            @click="goToNextMonth(accountProfileFilter)"
          >
            ›
          </button>
        </div>
      </div>
    </div>

    <div v-if="isFilterPanelOpen" class="filter-panel">
      <div class="filter-field">
        <label for="calendar-symbol">Symbol</label>
        <select id="calendar-symbol" v-model="selectedSymbol">
          <option value="all">All symbols</option>
          <option v-for="symbol in availableSymbols" :key="symbol" :value="symbol">{{ symbol }}</option>
        </select>
      </div>
      <div class="filter-field">
        <label for="calendar-side">Side</label>
        <select id="calendar-side" v-model="selectedSide">
          <option value="all">All sides</option>
          <option value="BUY">Buy</option>
          <option value="SELL">Sell</option>
        </select>
      </div>
      <div class="filter-field">
        <label for="calendar-strategy">Strategy</label>
        <select id="calendar-strategy" v-model="selectedStrategy">
          <option value="all">All strategies</option>
          <option v-for="strategy in availableStrategies" :key="strategy" :value="strategy">{{ strategy }}</option>
        </select>
      </div>
      <div class="filter-field">
        <label for="calendar-outcome">Outcome</label>
        <select id="calendar-outcome" v-model="selectedOutcome">
          <option value="all">All outcomes</option>
          <option value="profit">Profitable</option>
          <option value="loss">Losing</option>
          <option value="breakeven">Breakeven</option>
        </select>
      </div>
      <div class="filter-field">
        <label for="calendar-status">Trades</label>
        <select id="calendar-status" v-model="selectedStatus">
          <option value="closed">Closed trades</option>
          <option value="all">All trades</option>
        </select>
      </div>
      <button
        type="button"
        class="clear-filters"
        :disabled="!activeFilterCount"
        @click="clearFilters"
      >
        Clear filters
      </button>
    </div>

    <details v-if="!isLoading && !error" class="additional-insights">
      <summary>Daily curve, weekday and intraday patterns</summary>
      <div class="additional-insights-grid">
        <article class="insight-card curve-insight">
          <h4>Daily P&amp;L Curve</h4>
          <p class="insight-caption">Cumulative P&amp;L across the selected period's trading days</p>
          <div v-if="dailyPnlCurve.length === 0" class="empty-insight">No daily results to chart yet.</div>
          <svg
            v-else
            class="pnl-chart"
            viewBox="0 0 640 180"
            role="img"
            :aria-label="`Cumulative daily P&L chart for ${currentMonthName} ${currentYear}`"
          >
            <line
              x1="20"
              :y1="curveZeroY"
              x2="620"
              :y2="curveZeroY"
              class="chart-zero-line"
            />
            <polyline :points="dailyPnlCurvePoints" class="chart-curve" />
            <circle
              v-for="point in dailyPnlCurve"
              :key="point.date"
              :cx="point.x"
              :cy="point.y"
              r="3"
              class="chart-point"
            >
              <title>{{ formatDate(point.date) }}: {{ formatSignedCurrency(point.dailyPnL) }} daily, {{ formatSignedCurrency(point.cumulativePnL) }} cumulative</title>
            </circle>
          </svg>
          <div v-if="dailyPnlCurve.length > 0" class="chart-axis-labels">
            <span>{{ formatDate(dailyPnlCurve[0].date) }}</span>
            <span>{{ formatDate(dailyPnlCurve[dailyPnlCurve.length - 1].date) }}</span>
          </div>
        </article>

        <article class="insight-card weekday-insight">
          <h4>Average results by weekday</h4>
          <p class="insight-caption">
            Average net P&amp;L per day traded over the past year. A result label needs at least 3 trading days.
          </p>
          <p v-if="weekdayHistoryError" class="insight-error" role="alert">{{ weekdayHistoryError }}</p>
          <p v-else-if="weekdayHistoryLoading" class="empty-insight">Loading historical weekday data...</p>
          <div v-else-if="!weekdayHistory.length" class="empty-insight">Not enough historical data yet.</div>
          <div v-else class="weekday-list">
            <div v-for="day in weekdayInsights" :key="day.name" class="weekday-row">
              <span class="weekday-name">{{ day.name }}</span>
              <span class="weekday-sessions">{{ day.sessions }} trading {{ day.sessions === 1 ? 'day' : 'days' }}</span>
              <span
                v-if="day.sessions >= 3"
                class="weekday-badge"
                :class="day.avgPnL > 0 ? 'profit' : day.avgPnL < 0 ? 'loss' : 'neutral'"
              >
                {{ day.avgPnL > 0 ? 'Avg. profit' : day.avgPnL < 0 ? 'Avg. loss' : 'Break-even' }}
              </span>
              <span v-else class="weekday-badge neutral">
                {{ day.sessions ? `Need ${3 - day.sessions} more` : 'No trades yet' }}
              </span>
              <strong :class="pnlClass(day.avgPnL)">{{ formatSignedCurrency(day.avgPnL) }}<small>/day</small></strong>
            </div>
          </div>
        </article>

        <article class="insight-card intraday-insight">
          <h4>Intraday Entry-Time Patterns</h4>
          <p class="insight-caption">P&amp;L grouped by local entry hour</p>
          <div v-if="intradayPatterns.length === 0" class="empty-insight">
            No entry timestamps with a time of day are available for this month.
          </div>
          <div v-else class="intraday-list">
            <div v-for="pattern in intradayPatterns" :key="pattern.hour" class="intraday-row">
              <span class="intraday-hour">{{ formatHour(pattern.hour) }}</span>
              <span class="intraday-track">
                <span
                  class="intraday-bar"
                  :class="pattern.pnl >= 0 ? 'profit' : 'loss'"
                  :style="{ width: `${pattern.width}%` }"
                />
              </span>
              <strong :class="pnlClass(pattern.pnl)">{{ formatSignedCurrency(pattern.pnl) }}</strong>
              <small>{{ pattern.trades }} trade{{ pattern.trades !== 1 ? 's' : '' }}</small>
            </div>
          </div>
        </article>
      </div>
    </details>

    <div v-if="isLoading" class="loading-state"><p>Loading calendar data...</p></div>
    <div v-else-if="error" class="error-state">
      <p>{{ error }}</p>
      <button class="retry-button" @click="retryCalendar(accountProfileFilter)">Retry</button>
    </div>
    <div v-else class="calendar-container">
      <div class="calendar-grid">
        <div v-for="day in dayHeaders" :key="day" class="day-header">{{ day }}</div>
        <div class="day-header week-header">Week</div>

        <template v-for="(week, weekIndex) in calendarWeeks" :key="weekIndex">
          <div
            v-for="day in week.days"
            :key="day.date"
            class="calendar-day"
            :class="{
              'other-month': !day.isCurrentMonth,
              'has-trades': day.trades.length > 0,
              'today': day.isToday,
              'profit-day': day.trades.length > 0 && day.totalPnL > 0,
              'loss-day': day.trades.length > 0 && day.totalPnL < 0,
              'neutral-day': day.trades.length > 0 && day.totalPnL === 0
            }"
            :role="day.trades.length > 0 ? 'button' : null"
            :tabindex="day.trades.length > 0 ? 0 : -1"
            :aria-label="dayAriaLabel(day)"
            @click="showTradeDetails(day)"
            @keydown.enter.prevent="showTradeDetails(day)"
            @keydown.space.prevent="showTradeDetails(day)"
          >
            <span class="day-number">{{ day.dayNumber }}</span>
            <template v-if="day.trades.length > 0">
              <strong class="daily-pnl" :class="pnlClass(day.totalPnL)">
                {{ formatSignedCurrency(day.totalPnL) }}
              </strong>
              <span class="trade-count">{{ day.trades.length }} trade{{ day.trades.length !== 1 ? 's' : '' }}</span>
            </template>
          </div>
          <div class="week-total">
            <strong :class="pnlClass(week.pnl)">{{ formatSignedCurrency(week.pnl) }}</strong>
            <span>{{ week.tradeCount }} trade{{ week.tradeCount !== 1 ? 's' : '' }}</span>
          </div>
        </template>
      </div>
      <footer class="calendar-footer">
        <span>{{ tradingDayCount }} trading days · {{ greenDayCount }} green</span>
        <strong>
          {{ selectedRange === 'all' ? 'Month' : rangeLabel }}:
          <span :class="pnlClass(netPnL)">{{ formatSignedCurrency(netPnL) }}</span>
        </strong>
      </footer>
    </div>

    <section v-if="!isLoading && !error" class="performance-section" aria-labelledby="insights-title">
      <div class="performance-heading">
        <div>
          <h3 id="insights-title">Performance insights</h3>
          <p>{{ selectedRange === 'all' ? 'Visible month' : rangeLabel }} × active filters · Closed trades, after saved fees · {{ timezoneName }}</p>
        </div>
        <button type="button" class="matching-trades-link" @click="viewMatchingTrades">
          View matching trades <span aria-hidden="true">↗</span>
        </button>
      </div>

      <div class="metric-grid metric-grid-primary">
        <article class="metric-card">
          <div class="metric-label">Net P&amp;L <span class="metric-help" :title="`Net result from ${closedTrades.length} closed trades in the selected period.`">?</span></div>
          <strong class="metric-value" :class="pnlClass(netPnL)">{{ formatSignedCurrency(netPnL) }}</strong>
          <span class="metric-note">{{ tradingDayCount }} trading days · {{ selectedCurrencySymbol }}</span>
        </article>
        <article class="metric-card">
          <div class="metric-label">Average daily P&amp;L <span class="metric-help" title="Net P&L divided by days with at least one closed trade.">?</span></div>
          <strong class="metric-value" :class="pnlClass(averageDailyPnL)">{{ formatSignedCurrency(averageDailyPnL) }}</strong>
          <span class="metric-note">Per trading day</span>
        </article>
        <article class="metric-card">
          <div class="metric-label">Trade win rate <span class="metric-help" title="Winning closed trades divided by all closed trades, including breakeven trades.">?</span></div>
          <strong class="metric-value">{{ tradeWinRate.toFixed(1) }}%</strong>
          <span class="metric-note">{{ winningTradeCount }} wins · {{ losingTradeCount }} losses · {{ breakevenTradeCount }} break-even</span>
        </article>
        <article class="metric-card">
          <div class="metric-label">Total closed trades <span class="metric-help" title="Closed trade records, not individual order executions.">?</span></div>
          <strong class="metric-value">{{ closedTrades.length }}</strong>
          <span class="metric-note">Round-trip trade records</span>
        </article>
      </div>

      <div class="metric-grid metric-grid-secondary">
        <article class="metric-card day-extremes-card">
          <div class="metric-label">Best &amp; worst day</div>
          <button
            v-if="bestDay"
            type="button"
            class="extreme-row"
            @click="openDay(bestDay.date)"
          >
            <span>{{ bestDay.pnl < 0 ? 'Least losing day' : 'Best day' }}</span>
            <strong :class="pnlClass(bestDay.pnl)">{{ formatSignedCurrency(bestDay.pnl) }}</strong>
            <span class="extreme-date">{{ shortDate(bestDay.date) }} ↗</span>
          </button>
          <button
            v-if="worstDay"
            type="button"
            class="extreme-row"
            @click="openDay(worstDay.date)"
          >
            <span>Worst day</span>
            <strong class="loss">{{ formatSignedCurrency(worstDay.pnl) }}</strong>
            <span class="extreme-date">{{ shortDate(worstDay.date) }} ↗</span>
          </button>
          <span v-if="!bestDay" class="metric-note">No closed-trade days in this period.</span>
          <span class="metric-note">Highest and lowest daily net P&amp;L.</span>
        </article>

        <article class="metric-card average-days-card">
          <div class="metric-label">Average green &amp; red day</div>
          <div class="average-day-row">
            <span>{{ greenDayCount }} profitable days</span>
            <strong class="profit">{{ formatSignedCurrency(averageGreenDayPnL) }}</strong>
          </div>
          <div class="average-day-row">
            <span>{{ redDayCount }} losing days</span>
            <strong class="loss">{{ formatSignedCurrency(averageRedDayPnL) }}</strong>
          </div>
          <span class="metric-note">Each average uses only its own group.</span>
        </article>

        <article class="metric-card consistency-card">
          <div class="metric-label">Day consistency <span class="metric-help" title="Profitable trading days divided by all days with closed trades.">?</span></div>
          <strong class="metric-value">{{ dayConsistency.toFixed(1) }}%</strong>
          <span class="metric-note">{{ greenDayCount }} positive · {{ redDayCount }} negative · {{ flatDayCount }} flat days</span>
        </article>
      </div>
    </section>

    <!-- Trade Details Modal -->
    <div v-if="selectedDay" class="modal-overlay" @click="closeTradeDetails">
      <div class="trade-details-modal" @click.stop>
        <div class="modal-header">
          <h3>Trades for {{ formatDate(selectedDay.date) }}</h3>
          <button class="close-button" @click="closeTradeDetails">×</button>
        </div>
        <div class="modal-content">
          <div class="day-summary">
            <div class="summary-item">
              <span class="label">Total Trades:</span>
              <span class="value">{{ selectedDay.trades.length }}</span>
            </div>
            <div class="summary-item">
              <span class="label">Daily P&L:</span>
              <span
                class="value"
                :class="{
                  'profit': selectedDay.totalPnL > 0,
                  'loss': selectedDay.totalPnL < 0,
                  'neutral': selectedDay.totalPnL === 0
                }"
              >
                {{ selectedDay.totalPnL >= 0 ? '+' : '' }}{{ selectedCurrencySymbol }}{{ formatCurrency(Math.abs(selectedDay.totalPnL)) }}
              </span>
            </div>
          </div>

          <div class="day-actions">
            <button type="button" class="history-link" @click="goToTradeHistory(selectedDay.date)">
              View these trades in Trade History
            </button>
          </div>

          <div class="trades-detail-list">
            <div
              v-for="trade in selectedDay.trades"
              :key="trade.id || `${trade.symbol}-${trade.entryDate}`"
              class="trade-detail-item"
              :class="{
                'profit': getTradePnL(trade) > 0,
                'loss': getTradePnL(trade) < 0,
                'neutral': getTradePnL(trade) === 0
              }"
            >
              <div class="trade-main-info">
                <span class="trade-symbol">{{ trade.symbol }}</span>
                <span class="trade-type" :class="getTradeType(trade).toLowerCase()">{{ getTradeType(trade) }}</span>
              </div>
              <div class="trade-prices">
                <span>Entry: {{ selectedCurrencySymbol }}{{ formatCurrency(trade.entryPrice) }}</span>
                <span>Exit: {{ trade.exitPrice ? `${selectedCurrencySymbol}${formatCurrency(trade.exitPrice)}` : 'Open' }}</span>
              </div>
              <div class="trade-pnl">
                {{ formatSignedCurrency(getTradePnL(trade)) }}
              </div>
              <div v-if="trade.notes || trade.lessonsLearned || trade.lessons" class="trade-journal-notes">
                <p v-if="trade.notes"><strong>Trade notes:</strong> {{ trade.notes }}</p>
                <p v-if="trade.lessonsLearned || trade.lessons"><strong>Lessons:</strong> {{ trade.lessonsLearned || trade.lessons }}</p>
              </div>
            </div>
          </div>

          <p v-if="!selectedDay.trades.some(trade => trade.notes || trade.lessonsLearned || trade.lessons)" class="no-journal-notes">
            No notes or lessons are attached to this day's trades.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useCalendar } from '@/composables/useCalendar'
import { useProfiles } from '@/composables/useProfiles'
import { formatToISODate } from '@/utils/dateUtils'

const { currencySymbol, activeProfiles, activeProfileId } = useProfiles()
const router = useRouter()

const {
  // State
  currentMonth,
  currentYear,
  calendarData,
  weekdayHistory,
  weekdayHistoryLoading,
  weekdayHistoryError,

  // Loading states
  isLoading,

  // Error states
  error,

  // Methods
  initializeCalendar,
  goToPreviousMonth,
  goToNextMonth,
  retryCalendar,
  loadCalendarData
} = useCalendar()

// Selected day for details modal
const selectedDay = ref(null)
const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const dateRanges = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
  { value: 'ytd', label: 'YTD' },
  { value: 'all', label: 'All' }
]

const selectedProfileId = ref('active')
const selectedRange = ref('all')
const isFilterPanelOpen = ref(false)
const selectedSymbol = ref('all')
const selectedSide = ref('all')
const selectedStrategy = ref('all')
const selectedOutcome = ref('all')
const selectedStatus = ref('closed')

const currentMonthName = computed(() => {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]
  return monthNames[currentMonth.value]
})

const accountProfileFilter = computed(() => {
  if (selectedProfileId.value === 'all') return 'all'
  if (selectedProfileId.value === 'active') return activeProfileId.value || undefined
  return selectedProfileId.value
})

const profileCurrencySymbols = computed(() => {
  const symbols = activeProfiles.value.map(profile => profile.settings?.currency || currencySymbol.value)
  return [...new Set(symbols)]
})

const hasMixedCurrencies = computed(() => profileCurrencySymbols.value.length > 1)

const selectedCurrencySymbol = computed(() => {
  if (selectedProfileId.value === 'all') {
    return profileCurrencySymbols.value[0] || currencySymbol.value
  }
  if (selectedProfileId.value === 'active' || !selectedProfileId.value) {
    return currencySymbol.value
  }
  const profile = activeProfiles.value.find(item => item.id === selectedProfileId.value)
  return profile?.settings?.currency || currencySymbol.value
})

const timezoneName = Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time'

const accountProfileFilterValue = () => accountProfileFilter.value

const handleProfileSelection = () => {
  selectedSymbol.value = 'all'
  selectedSide.value = 'all'
  selectedStrategy.value = 'all'
  selectedOutcome.value = 'all'
  loadCalendarData(accountProfileFilterValue())
}

watch(activeProfileId, (profileId) => {
  if (selectedProfileId.value === 'active' && profileId) {
    loadCalendarData(profileId)
  }
})

const availableSymbols = computed(() =>
  [...new Set([...weekdayHistory.value, ...calendarData.value].map(trade => trade.symbol).filter(Boolean))].sort()
)

const availableStrategies = computed(() =>
  [...new Set([...weekdayHistory.value, ...calendarData.value].map(trade => trade.strategy).filter(Boolean))].sort()
)

const activeFilterCount = computed(() =>
  [selectedSymbol.value, selectedSide.value, selectedStrategy.value, selectedOutcome.value]
    .filter(value => value !== 'all').length + (selectedStatus.value === 'all' ? 1 : 0)
)

const clearFilters = () => {
  selectedSymbol.value = 'all'
  selectedSide.value = 'all'
  selectedStrategy.value = 'all'
  selectedOutcome.value = 'all'
  selectedStatus.value = 'closed'
}

const isClosedTrade = (trade) => {
  if (trade.status) return String(trade.status).toUpperCase() === 'CLOSED'
  return Boolean(trade.exitDate || (trade.exitPrice !== null && trade.exitPrice !== undefined && trade.exitPrice !== 0))
}

const getTradePnL = (trade) => {
  const pnl = Number(trade.pnlAmount ?? trade.pnl ?? 0)
  return Number.isFinite(pnl) ? pnl : 0
}

const dateToISO = (date) => {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const selectedPeriod = computed(() => {
  let endDate = new Date(currentYear.value, currentMonth.value + 1, 0)
  const today = new Date()
  if (currentYear.value === today.getFullYear() && currentMonth.value === today.getMonth()) {
    endDate = today
  }
  const startDate = new Date(currentYear.value, currentMonth.value, 1)
  if (selectedRange.value === '7d') startDate.setDate(endDate.getDate() - 6)
  if (selectedRange.value === '30d') startDate.setDate(endDate.getDate() - 29)
  if (selectedRange.value === '90d') startDate.setDate(endDate.getDate() - 89)
  if (selectedRange.value === 'ytd') startDate.setMonth(0, 1)

  return { startDate: dateToISO(startDate), endDate: dateToISO(endDate) }
})

const rangeLabel = computed(() => {
  const selected = dateRanges.find(range => range.value === selectedRange.value)
  return selected?.label || 'All'
})

const matchesTradeFilters = (trade, includeStatus = true) => {
  if (includeStatus && selectedStatus.value === 'closed' && !isClosedTrade(trade)) return false
  if (selectedSymbol.value !== 'all' && trade.symbol !== selectedSymbol.value) return false
  if (selectedSide.value !== 'all' && getTradeType(trade) !== selectedSide.value) return false
  if (selectedStrategy.value !== 'all' && trade.strategy !== selectedStrategy.value) return false

  const pnl = getTradePnL(trade)
  if (selectedOutcome.value !== 'all' && !isClosedTrade(trade)) return false
  if (selectedOutcome.value === 'profit' && pnl <= 0) return false
  if (selectedOutcome.value === 'loss' && pnl >= 0) return false
  if (selectedOutcome.value === 'breakeven' && pnl !== 0) return false
  return true
}

const allLoadedTrades = computed(() => {
  const tradesById = new Map()
  const loadedTrades = [...weekdayHistory.value, ...calendarData.value]
  loadedTrades.forEach((trade, index) => {
    const key = trade.id || `${trade.symbol}-${trade.entryDate}-${getTradeType(trade)}-${index}`
    tradesById.set(key, trade)
  })
  return [...tradesById.values()]
})

const scopedTrades = computed(() => allLoadedTrades.value.filter(trade => {
  const date = formatToISODate(trade.entryDate)
  if (!date || date < selectedPeriod.value.startDate || date > selectedPeriod.value.endDate) return false
  return matchesTradeFilters(trade)
}))

const closedTrades = computed(() => scopedTrades.value.filter(isClosedTrade))

const dailyTotals = computed(() => {
  const dailyMap = new Map()
  closedTrades.value.forEach(trade => {
    const date = formatToISODate(trade.entryDate)
    if (!date) return
    const day = dailyMap.get(date) || { date, pnl: 0, trades: [] }
    day.pnl += getTradePnL(trade)
    day.trades.push(trade)
    dailyMap.set(date, day)
  })
  return [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date))
})

const netPnL = computed(() => closedTrades.value.reduce((sum, trade) => sum + getTradePnL(trade), 0))
const tradingDayCount = computed(() => dailyTotals.value.length)
const winningTradeCount = computed(() => closedTrades.value.filter(trade => getTradePnL(trade) > 0).length)
const losingTradeCount = computed(() => closedTrades.value.filter(trade => getTradePnL(trade) < 0).length)
const breakevenTradeCount = computed(() => closedTrades.value.filter(trade => getTradePnL(trade) === 0).length)
const tradeWinRate = computed(() =>
  closedTrades.value.length ? (winningTradeCount.value / closedTrades.value.length) * 100 : 0
)
const averageDailyPnL = computed(() => tradingDayCount.value ? netPnL.value / tradingDayCount.value : 0)
const greenDays = computed(() => dailyTotals.value.filter(day => day.pnl > 0))
const redDays = computed(() => dailyTotals.value.filter(day => day.pnl < 0))
const flatDays = computed(() => dailyTotals.value.filter(day => day.pnl === 0))
const greenDayCount = computed(() => greenDays.value.length)
const redDayCount = computed(() => redDays.value.length)
const flatDayCount = computed(() => flatDays.value.length)
const averageGreenDayPnL = computed(() =>
  greenDayCount.value ? greenDays.value.reduce((sum, day) => sum + day.pnl, 0) / greenDayCount.value : 0
)
const averageRedDayPnL = computed(() =>
  redDayCount.value ? redDays.value.reduce((sum, day) => sum + day.pnl, 0) / redDayCount.value : 0
)
const dayConsistency = computed(() =>
  tradingDayCount.value ? (greenDayCount.value / tradingDayCount.value) * 100 : 0
)
const bestDay = computed(() => dailyTotals.value.reduce((best, day) => !best || day.pnl > best.pnl ? day : best, null))
const worstDay = computed(() => dailyTotals.value.reduce((worst, day) => !worst || day.pnl < worst.pnl ? day : worst, null))

const weekdayInsights = computed(() => {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const stats = names.map(name => ({ name, dates: new Map() }))
  weekdayHistory.value.filter(trade => isClosedTrade(trade) && matchesTradeFilters(trade, false)).forEach(trade => {
    const date = formatToISODate(trade.entryDate)
    if (!date) return
    const weekday = new Date(`${date}T12:00:00`).getDay()
    const day = stats[weekday]
    if (!day) return
    day.dates.set(date, (day.dates.get(date) || 0) + getTradePnL(trade))
  })
  return stats.map(day => {
    const sessions = day.dates.size
    const totalPnL = Array.from(day.dates.values()).reduce((sum, pnl) => sum + pnl, 0)
    return { name: day.name, sessions, avgPnL: sessions ? totalPnL / sessions : 0 }
  })
})

const intradayPatterns = computed(() => {
  const hourlyStats = new Map()
  closedTrades.value.forEach(trade => {
    const entryDate = String(trade.entryDate || '')
    if (!/(?:T|\s)\d{2}:\d{2}/.test(entryDate)) return
    const parsedDate = new Date(entryDate)
    if (Number.isNaN(parsedDate.getTime())) return
    const hour = parsedDate.getHours()
    const stats = hourlyStats.get(hour) || { hour, pnl: 0, trades: 0 }
    stats.pnl += getTradePnL(trade)
    stats.trades++
    hourlyStats.set(hour, stats)
  })
  const patterns = Array.from(hourlyStats.values()).sort((a, b) => a.hour - b.hour)
  const maxPnL = Math.max(...patterns.map(pattern => Math.abs(pattern.pnl)), 1)
  return patterns.map(pattern => ({ ...pattern, width: Math.max(4, (Math.abs(pattern.pnl) / maxPnL) * 100) }))
})

const dailyPnlCurve = computed(() => {
  let cumulativePnL = 0
  const values = dailyTotals.value.map(day => {
    cumulativePnL += day.pnl
    return { date: day.date, dailyPnL: day.pnl, cumulativePnL }
  })
  if (!values.length) return []
  const allValues = values.map(point => point.cumulativePnL)
  const minimum = Math.min(0, ...allValues)
  const maximum = Math.max(0, ...allValues)
  const range = maximum - minimum || 1
  return values.map((point, index) => ({
    ...point,
    x: values.length === 1 ? 320 : 20 + (index * 600) / (values.length - 1),
    y: 12 + ((maximum - point.cumulativePnL) / range) * 136
  }))
})

const dailyPnlCurvePoints = computed(() =>
  dailyPnlCurve.value.map(point => `${point.x},${point.y}`).join(' ')
)

const curveZeroY = computed(() => {
  if (!dailyPnlCurve.value.length) return 80
  const values = dailyPnlCurve.value.map(point => point.cumulativePnL)
  const minimum = Math.min(0, ...values)
  const maximum = Math.max(0, ...values)
  const range = maximum - minimum || 1
  return 12 + (maximum / range) * 136
})

const calendarDays = computed(() => {
  const firstDay = new Date(currentYear.value, currentMonth.value, 1)
  const lastDay = new Date(currentYear.value, currentMonth.value + 1, 0)
  const startDate = new Date(firstDay)
  const endDate = new Date(lastDay)

  // Adjust to show full weeks
  startDate.setDate(startDate.getDate() - startDate.getDay())
  endDate.setDate(endDate.getDate() + (6 - endDate.getDay()))

  const days = []
  const currentDate = new Date(startDate)
  const today = new Date()

  while (currentDate <= endDate) {
    // Use local date parts to avoid UTC offset shifting the date (e.g. IST +5:30)
    const _ly = currentDate.getFullYear()
    const _lm = String(currentDate.getMonth() + 1).padStart(2, '0')
    const _ld = String(currentDate.getDate()).padStart(2, '0')
    const dateStr = `${_ly}-${_lm}-${_ld}`
    const dayTrades = scopedTrades.value.filter(trade => {
      const tradeDate = formatToISODate(trade.entryDate)
      return tradeDate === dateStr
    })
    const totalPnL = dayTrades
      .filter(isClosedTrade)
      .reduce((sum, trade) => sum + getTradePnL(trade), 0)

    days.push({
      date: dateStr,
      dayNumber: currentDate.getDate(),
      isCurrentMonth: currentDate.getMonth() === currentMonth.value,
      isToday: currentDate.toDateString() === today.toDateString(),
      trades: dayTrades,
      totalPnL
    })

    currentDate.setDate(currentDate.getDate() + 1)
  }

  return days
})

const calendarWeeks = computed(() => {
  const weeks = []
  for (let index = 0; index < calendarDays.value.length; index += 7) {
    const days = calendarDays.value.slice(index, index + 7)
    weeks.push({
      days,
      pnl: days.reduce((sum, day) => sum + day.totalPnL, 0),
      tradeCount: days.reduce((sum, day) => sum + day.trades.filter(isClosedTrade).length, 0)
    })
  }
  return weeks
})

const formatCurrency = (amount) => {
  return Math.abs(amount).toLocaleString('en-IN')
}

const formatSignedCurrency = (amount) =>
  `${amount > 0 ? '+' : amount < 0 ? '−' : ''}${selectedCurrencySymbol.value}${formatCurrency(amount)}`

const pnlClass = (amount) => amount > 0 ? 'profit' : amount < 0 ? 'loss' : 'neutral'

const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00`

const getTradeType = (trade) => trade.type || trade.tradeType || ''

const formatDate = (dateString) => new Date(`${dateString}T12:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

const shortDate = (dateString) => new Date(`${dateString}T12:00:00`).toLocaleDateString('en-US', {
  month: 'short',
  day: 'numeric'
})

const showTradeDetails = (day) => {
  if (day.trades.length > 0) selectedDay.value = day
}

const openDay = (date) => {
  const day = calendarDays.value.find(item => item.date === date)
  if (day) showTradeDetails(day)
}

const dayAriaLabel = (day) => {
  const date = formatDate(day.date)
  return day.trades.length
    ? `${date}, ${day.trades.length} trades, ${formatSignedCurrency(day.totalPnL)}`
    : date
}

const viewMatchingTrades = () => {
  router.push({
    name: 'TradeHistory',
    query: {
      startDate: selectedPeriod.value.startDate,
      endDate: selectedPeriod.value.endDate,
      profileId: accountProfileFilter.value,
      symbol: selectedSymbol.value,
      type: selectedSide.value,
      strategy: selectedStrategy.value,
      outcome: selectedOutcome.value === 'all' ? undefined : selectedOutcome.value,
      profitability: ['profit', 'loss'].includes(selectedOutcome.value) ? selectedOutcome.value : undefined
    }
  })
}

const closeTradeDetails = () => {
  selectedDay.value = null
}

const goToTradeHistory = (date) => {
  closeTradeDetails()
  router.push({
    name: 'TradeHistory',
    query: { date, profileId: accountProfileFilter.value }
  })
}

onMounted(() => {
  initializeCalendar(accountProfileFilter.value)
})
</script>

<style scoped>
.calendar-view {
  display: flex;
  flex-direction: column;
  padding: 1rem;
  width: 100%;
  max-width: none;
  margin: 0;
  box-sizing: border-box;
}

.calendar-header {
  display: flex;
  order: 0;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 0.75rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--bd-e5e7eb);
}

.calendar-header h2 {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin: 0;
  color: var(--fg-242424);
  font-size: 1.15rem;
  font-weight: 650;
}

.calendar-title-icon {
  display: inline-grid;
  width: 1.55rem;
  height: 1.55rem;
  place-items: center;
  border-radius: 0.4rem;
  background: var(--bg-f1f3f5);
  color: var(--fg-555555);
}

.calendar-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.account-select select,
.filter-toggle,
.month-nav-button {
  min-height: 2rem;
  border: 1px solid var(--bd-dedede);
  border-radius: 0.5rem;
  background: var(--bg-ffffff);
  color: var(--fg-262626);
  font: inherit;
}

.account-select select {
  min-width: 9rem;
  padding: 0.4rem 1.8rem 0.4rem 0.6rem;
}

.range-switch {
  display: flex;
  align-items: center;
  padding: 0.15rem;
  border: 1px solid var(--bd-dedede);
  border-radius: 0.55rem;
  background: var(--bg-f8f8f8);
}

.range-switch button {
  min-width: 2rem;
  min-height: 1.7rem;
  padding: 0.25rem 0.4rem;
  border: 0;
  border-radius: 0.35rem;
  background: transparent;
  color: var(--fg-444444);
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;
}

.range-switch button.active {
  background: var(--bg-ffffff);
  box-shadow: 0 1px 3px #0002;
  font-weight: 650;
}

.filter-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.65rem;
  cursor: pointer;
}

.filter-toggle.active {
  border-color: #9ca3af;
  background: var(--bg-f8fafc);
}

.filter-count {
  display: inline-grid;
  min-width: 1.15rem;
  height: 1.15rem;
  place-items: center;
  border-radius: 999px;
  background: var(--bg-e5e7eb);
  font-size: 0.7rem;
}

.month-navigation {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.month-nav-button {
  width: 2rem;
  padding: 0;
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
}

.month-nav-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.current-month {
  min-width: 7.8rem;
  color: var(--fg-262626);
  font-size: 0.88rem;
  font-weight: 600;
  text-align: center;
}

.filter-panel {
  order: 1;
  display: grid;
  grid-template-columns: repeat(5, minmax(9rem, 1fr)) auto;
  align-items: end;
  gap: 0.75rem;
  margin: 0 0 0.75rem;
  padding: 0.85rem;
  border: 1px solid var(--bd-e5e7eb);
  border-radius: 0.75rem;
  background: var(--bg-ffffff);
  box-shadow: 0 4px 12px #0000000a;
}

.filter-field label {
  display: block;
  margin-bottom: 0.3rem;
  color: var(--fg-626262);
  font-size: 0.72rem;
  font-weight: 600;
}

.filter-field select {
  width: 100%;
  min-height: 2.2rem;
  padding: 0.4rem 0.55rem;
  border: 1px solid var(--bd-dedede);
  border-radius: 0.45rem;
  background: var(--bg-ffffff);
  color: var(--fg-262626);
  font: inherit;
  font-size: 0.8rem;
}

.clear-filters {
  min-height: 2.2rem;
  padding: 0.4rem 0.7rem;
  border: 1px solid var(--bd-dedede);
  border-radius: 0.45rem;
  background: var(--bg-ffffff);
  color: var(--fg-444444);
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
}

.clear-filters:disabled {
  opacity: 0.45;
  cursor: default;
}

.calendar-container {
  order: 2;
  overflow: hidden;
  border: 1px solid var(--bd-dedede);
  border-radius: 0.85rem;
  background: var(--bg-ffffff);
  box-shadow: 0 2px 6px #0000000c;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr)) minmax(4.5rem, 0.55fr);
  gap: 0.25rem;
  padding: 0.5rem;
}

.day-header {
  min-height: 1.45rem;
  padding: 0.2rem 0.4rem;
  border: 0;
  background: var(--bg-ffffff);
  color: var(--fg-6b6b6b);
  font-size: 0.68rem;
  font-weight: 500;
  text-align: left;
}

.week-header {
  text-align: right;
}

.calendar-day {
  display: flex;
  min-width: 0;
  min-height: 4.2rem;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.15rem;
  padding: 0.4rem;
  border: 1px solid transparent;
  border-radius: 0.35rem;
  background: var(--bg-f7f7f7);
  color: var(--fg-333333);
  cursor: default;
  transition: filter 0.15s ease;
}

.calendar-day:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 1px;
}

.calendar-day.has-trades {
  cursor: pointer;
}

.calendar-day.has-trades:hover {
  filter: brightness(0.97);
}

.calendar-day.other-month {
  opacity: 0.3;
}

.calendar-day.today {
  box-shadow: inset 0 0 0 1px #6b91e5;
}

.calendar-day.profit-day {
  border-color: var(--bd-d3ead5);
  background: var(--bg-e0f0e0);
}

.calendar-day.loss-day {
  border-color: var(--bd-f0d7d4);
  background: var(--bg-f9e3e0);
}

.calendar-day.neutral-day {
  border-color: var(--bd-e5e7eb);
  background: var(--bg-f4f4f4);
}

.day-number {
  color: var(--fg-666666);
  font-size: 0.68rem;
  line-height: 1;
}

.daily-pnl {
  font-size: 0.78rem;
  font-weight: 700;
  line-height: 1.15;
}

.trade-count {
  color: var(--fg-595959);
  font-size: 0.66rem;
  line-height: 1.15;
}

.profit {
  color: var(--fg-16803c) !important;
}

.loss {
  color: #d93636 !important;
}

.neutral {
  color: var(--fg-555555) !important;
}

.week-total {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 0.2rem;
  padding: 0.35rem;
  border-radius: 0.35rem;
  background: var(--bg-fafafa);
  text-align: right;
}

.week-total strong {
  font-size: 0.75rem;
}

.week-total span {
  color: var(--fg-777777);
  font-size: 0.63rem;
}

.calendar-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.6rem 0.85rem;
  border-top: 1px solid var(--bd-ededed);
  color: var(--fg-666666);
  font-size: 0.75rem;
}

.calendar-footer strong {
  color: var(--fg-333333);
  font-size: 0.85rem;
}

.calendar-footer strong span {
  margin-left: 0.25rem;
}

.performance-section {
  order: 3;
  margin-top: 1.35rem;
}

.performance-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.75rem;
}

.performance-heading h3 {
  margin: 0 0 0.2rem;
  color: var(--fg-252525);
  font-size: 0.95rem;
}

.performance-heading p {
  margin: 0;
  color: var(--fg-777777);
  font-size: 0.7rem;
}

.matching-trades-link {
  padding: 0.25rem 0;
  border: 0;
  background: transparent;
  color: var(--fg-666666);
  font: inherit;
  font-size: 0.7rem;
  cursor: pointer;
}

.matching-trades-link:hover {
  color: var(--fg-111111);
}

.metric-grid {
  display: grid;
  gap: 0.6rem;
}

.metric-grid-primary {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-bottom: 0.6rem;
}

.metric-grid-secondary {
  grid-template-columns: 1.1fr 1.1fr 0.8fr;
}

.metric-card {
  display: flex;
  min-width: 0;
  min-height: 6.2rem;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.9rem 1rem;
  border: 1px solid var(--bd-dedede);
  border-radius: 0.8rem;
  background: var(--bg-ffffff);
  box-shadow: 0 2px 5px #0000000c;
}

.metric-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  color: var(--fg-656565);
  font-size: 0.62rem;
  font-weight: 650;
  letter-spacing: 0.08em;
  line-height: 1.3;
  text-transform: uppercase;
}

.metric-help {
  display: inline-grid;
  width: 1rem;
  height: 1rem;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--bd-bcbcbc);
  border-radius: 50%;
  color: var(--fg-777777);
  font-size: 0.65rem;
  letter-spacing: 0;
  cursor: help;
}

.metric-value {
  color: var(--fg-222222);
  font-size: 1.45rem;
  font-weight: 700;
  line-height: 1.2;
}

.metric-note {
  color: var(--fg-777777);
  font-size: 0.68rem;
  line-height: 1.35;
}

.day-extremes-card,
.average-days-card,
.consistency-card {
  min-height: 7.3rem;
}

.extreme-row,
.average-day-row {
  display: grid;
  grid-template-columns: minmax(4rem, 1fr) auto auto;
  align-items: center;
  gap: 0.55rem;
  padding: 0.2rem 0;
  border: 0;
  background: transparent;
  color: var(--fg-555555);
  font: inherit;
  font-size: 0.7rem;
  text-align: left;
}

.extreme-row {
  cursor: pointer;
}

.extreme-row:hover .extreme-date {
  text-decoration: underline;
}

.extreme-row strong,
.average-day-row strong {
  font-size: 0.75rem;
}

.extreme-date {
  color: var(--fg-555555);
  white-space: nowrap;
}

.average-day-row {
  grid-template-columns: 1fr auto;
}

.consistency-card .metric-value {
  margin-top: 0.4rem;
}

.additional-insights {
  order: 4;
  margin: 1rem 0 0;
  border-top: 1px solid var(--bd-e5e7eb);
}

.additional-insights > summary {
  padding: 0.75rem 0;
  color: var(--fg-565656);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.additional-insights-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
  padding-bottom: 0.5rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  clip-path: inset(50%);
  border: 0;
}

@media (min-width: 768px) {
  .calendar-header {
    flex-direction: row;
    justify-content: space-between;
  }
}

.monthly-summary {
  margin-bottom: 2rem;
  display: flex;
  justify-content: center;
}

.insights-section {
  margin: 0 0 2rem;
}

.insights-section > h3 {
  margin: 0 0 1rem;
  color: var(--fg-374151);
  font-size: 1.25rem;
}

.insights-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.insight-card {
  min-width: 0;
  padding: 1rem;
  background: var(--bg-ffffff);
  border: 1px solid var(--bd-e5e7eb);
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.insight-card h4 {
  margin: 0 0 0.35rem;
  color: var(--fg-374151);
  font-size: 1rem;
}

.insight-caption {
  margin: 0 0 0.75rem;
  color: var(--fg-6b7280);
  font-size: 0.8rem;
}

.empty-insight,
.insight-error {
  margin: 0.75rem 0 0;
  color: var(--fg-6b7280);
  font-size: 0.875rem;
}

.insight-error {
  color: #b91c1c;
}

.weekly-list,
.weekday-list,
.intraday-list {
  display: flex;
  flex-direction: column;
}

.weekly-row,
.weekday-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 0;
  border-top: 1px solid var(--bd-f3f4f6);
  font-size: 0.875rem;
}

.weekly-row:first-child,
.weekday-row:first-child {
  border-top: 0;
}

.weekly-session-count,
.weekday-sessions {
  color: var(--fg-6b7280);
  font-size: 0.75rem;
}

.weekly-row strong,
.weekday-row strong,
.intraday-row strong {
  white-space: nowrap;
  font-size: 0.8rem;
}

.weekly-row strong.profit,
.weekday-row strong.profit,
.intraday-row strong.profit {
  color: var(--fg-15803d);
}

.weekly-row strong.loss,
.weekday-row strong.loss,
.intraday-row strong.loss {
  color: #b91c1c;
}

.weekly-row strong.neutral,
.weekday-row strong.neutral,
.intraday-row strong.neutral {
  color: var(--fg-6b7280);
}

.weekday-row {
  grid-template-columns: minmax(4.5rem, 0.8fr) auto minmax(7rem, 1fr) auto;
}

.weekday-name {
  font-weight: 600;
}

.weekday-badge {
  justify-self: start;
  padding: 0.2rem 0.45rem;
  border-radius: 999px;
  font-size: 0.68rem;
  white-space: nowrap;
}

.weekday-badge.profit {
  background: var(--bg-dcfce7);
  color: var(--fg-166534);
}

.weekday-badge.loss {
  background: var(--bg-fee2e2);
  color: var(--fg-991b1b);
}

.weekday-badge.neutral {
  background: var(--bg-f3f4f6);
  color: var(--fg-6b7280);
}

.weekday-row strong small {
  margin-left: 0.2rem;
  color: var(--fg-6b7280);
  font-weight: 400;
}

.pnl-chart {
  display: block;
  width: 100%;
  min-height: 120px;
  overflow: visible;
}

.chart-zero-line {
  stroke: var(--bd-d1d5db);
  stroke-dasharray: 4 4;
  stroke-width: 1;
}

.chart-curve {
  fill: none;
  stroke: #2563eb;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 3;
}

.chart-point {
  fill: var(--bg-ffffff);
  stroke: #2563eb;
  stroke-width: 2;
}

.chart-axis-labels {
  display: flex;
  justify-content: space-between;
  color: var(--fg-6b7280);
  font-size: 0.7rem;
}

.intraday-row {
  display: grid;
  grid-template-columns: 3.25rem minmax(2rem, 1fr) auto 3rem;
  align-items: center;
  gap: 0.6rem;
  padding: 0.35rem 0;
}

.intraday-hour,
.intraday-row small {
  color: var(--fg-6b7280);
  font-size: 0.75rem;
}

.intraday-track {
  height: 0.65rem;
  overflow: hidden;
  background: var(--bg-f3f4f6);
  border-radius: 999px;
}

.intraday-bar {
  display: block;
  height: 100%;
  border-radius: inherit;
}

.intraday-bar.profit {
  background: #22c55e;
}

.intraday-bar.loss {
  background: #ef4444;
}

.total-pnl-card {
  background: var(--bg-ffffff);
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  border: 1px solid var(--bd-e5e7eb);
  text-align: center;
  min-width: 280px;
}

.total-pnl-label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--fg-6b7280);
  margin-bottom: 0.5rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.total-pnl-amount {
  font-size: 2rem;
  font-weight: 700;
  margin-bottom: 0.75rem;
}

.total-pnl-amount.profit {
  color: #10b981;
}

.total-pnl-amount.loss {
  color: #ef4444;
}

.total-pnl-amount.neutral {
  color: var(--fg-6b7280);
}

.monthly-stats {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  color: var(--fg-6b7280);
  flex-wrap: wrap;
}

@media (min-width: 640px) {
  .monthly-stats {
    gap: 1rem;
  }
}

.stat-item {
  background: var(--bg-f3f4f6);
  padding: 0.25rem 0.75rem;
  border-radius: 20px;
  font-weight: 500;
}

.stat-item.win {
  background: var(--bg-d1fae5);
  color: var(--fg-065f46);
}

.stat-item.loss {
  background: var(--bg-fee2e2);
  color: var(--fg-991b1b);
}

.calendar-header h2 {
  margin: 0;
  font-size: 1.5rem;
  color: var(--fg-374151);
  font-weight: 600;
}

.month-navigation {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.nav-button {
  padding: 0.5rem 1rem;
  background: var(--bg-f3f4f6);
  border: 1px solid var(--bd-d1d5db);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.nav-button:hover:not(:disabled) {
  background: var(--bg-e5e7eb);
}

.nav-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.current-month {
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--fg-374151);
  min-width: 200px;
  text-align: center;
}

.loading-state, .error-state {
  text-align: center;
  padding: 3rem;
  color: var(--fg-6b7280);
}

.retry-button {
  padding: 0.5rem 1rem;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  margin-top: 1rem;
}

.calendar-container {
  background: var(--bg-ffffff);
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  border: 1px solid var(--bd-e5e7eb);
  overflow: hidden;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
}

.day-header {
  background: var(--bg-f9fafb);
  padding: 0.75rem;
  text-align: center;
  font-weight: 600;
  color: var(--fg-6b7280);
  border-bottom: 1px solid var(--bd-e5e7eb);
  font-size: 0.875rem;
}

.calendar-day {
  border-right: 1px solid var(--bd-e5e7eb);
  border-bottom: 1px solid var(--bd-e5e7eb);
  min-height: 90px;
  padding: 0.375rem;
  position: relative;
  cursor: pointer;
  transition: background-color 0.2s;
}

.calendar-day:nth-child(7n) {
  border-right: none;
}

.calendar-day:hover {
  background: var(--bg-f9fafb);
}

.calendar-day:focus-visible {
  z-index: 1;
  outline: 3px solid #2563eb;
  outline-offset: -3px;
}

.calendar-day.other-month {
  background: var(--bg-f9fafb);
  color: #9ca3af;
}

.calendar-day.today {
  background: var(--bg-eff6ff);
  border: 2px solid #3b82f6;
}

.calendar-day.has-trades {
  cursor: pointer;
  border: 1px solid var(--bd-d1d5db);
}

.calendar-day.has-trades:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.calendar-day.profit-day {
  background: var(--bg-f0fdf4);
  border: 1px solid #22c55e;
}

.calendar-day.profit-day:hover {
  background: var(--bg-dcfce7);
}

.calendar-day.loss-day {
  background: var(--bg-fef2f2);
  border: 1px solid #ef4444;
}

.calendar-day.loss-day:hover {
  background: var(--bg-fee2e2);
}

.calendar-day.neutral-day {
  background: var(--bg-f9fafb);
  border: 1px solid #9ca3af;
}

.calendar-day.neutral-day:hover {
  background: var(--bg-f3f4f6);
}

.day-number {
  font-weight: 600;
  margin-bottom: 0.125rem;
  font-size: 0.875rem;
}

.trades-summary {
  font-size: 0.75rem;
  margin-bottom: 0.375rem;
}

.trade-count {
  color: var(--fg-6b7280);
  margin-bottom: 0.125rem;
  line-height: 1.2;
  font-size: 0.75rem;
  font-weight: 500;
}

.daily-pnl {
  font-weight: 700;
  font-size: 0.875rem;
}

.daily-pnl.profit {
  color: var(--fg-15803d);
  /* background: rgba(34, 197, 94, 0.1); */
  padding: 0.125rem 0.25rem;
  border-radius: 4px;
}

.daily-pnl.loss {
  color: #b91c1c;
  /* background: rgba(239, 68, 68, 0.1); */
  padding: 0.125rem 0.25rem;
  border-radius: 4px;
}

.daily-pnl.neutral {
  color: var(--fg-6b7280);
  background: rgba(107, 114, 128, 0.1);
  padding: 0.125rem 0.25rem;
  border-radius: 4px;
}



/* Modal Styles */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.trade-details-modal {
  background: var(--bg-ffffff);
  border-radius: 12px;
  max-width: 600px;
  width: 100%;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid var(--bd-e5e7eb);
}

.modal-header h3 {
  margin: 0;
  font-size: 1.25rem;
  color: var(--fg-374151);
}

.close-button {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: var(--fg-6b7280);
  padding: 0.25rem;
}

.close-button:hover {
  color: var(--fg-374151);
}

.modal-content {
  padding: 1.5rem;
}

.day-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: var(--bg-f9fafb);
  border-radius: 8px;
  margin-bottom: 1.5rem;
}

.summary-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.summary-item .label {
  font-size: 0.875rem;
  color: var(--fg-6b7280);
}

.summary-item .value {
  font-weight: 600;
  font-size: 1.125rem;
}

.summary-item .value.profit {
  color: var(--fg-16a34a);
}

.summary-item .value.loss {
  color: #dc2626;
}

.summary-item .value.neutral {
  color: var(--fg-6b7280);
}

.trades-detail-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.trade-detail-item {
  padding: 1rem;
  border-radius: 8px;
  border-left: 4px solid transparent;
  background: var(--bg-f9fafb);
}

.trade-detail-item.profit {
  border-left-color: #22c55e;
  background: rgba(34, 197, 94, 0.05);
}

.trade-detail-item.loss {
  border-left-color: #ef4444;
  background: rgba(239, 68, 68, 0.05);
}

.trade-detail-item.neutral {
  border-left-color: #6b7280;
  background: rgba(107, 114, 128, 0.05);
}

.trade-main-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
}

.trade-symbol {
  font-weight: 700;
  font-size: 15px;
  color: var(--fg-374151);
}

.trade-type {
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
}

.trade-type.buy {
  background: rgba(34, 197, 94, 0.1);
  color: var(--fg-16a34a);
}

.trade-type.sell {
  background: rgba(239, 68, 68, 0.1);
  color: #dc2626;
}

.trade-prices {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
  color: var(--fg-6b7280);
  font-size: 0.875rem;
}

.trade-pnl {
  font-weight: 700;
  font-size: 15px;
  text-align: right;
}

.day-actions {
  margin: -0.5rem 0 1rem;
  text-align: right;
}

.history-link {
  padding: 0;
  border: 0;
  background: none;
  color: #2563eb;
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
  text-decoration: underline;
}

.trade-journal-notes {
  margin-top: 0.75rem;
  padding-top: 0.65rem;
  border-top: 1px solid var(--bd-e5e7eb);
  color: var(--fg-4b5563);
  font-size: 0.85rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.trade-journal-notes p {
  margin: 0.35rem 0 0;
}

.trade-journal-notes p:first-child {
  margin-top: 0;
}

.no-journal-notes {
  margin: 1rem 0 0;
  color: var(--fg-6b7280);
  font-size: 0.875rem;
  text-align: center;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .insights-grid {
    grid-template-columns: 1fr;
  }

  .weekday-row {
    grid-template-columns: minmax(4rem, 0.8fr) auto minmax(6rem, 1fr) auto;
    gap: 0.4rem;
  }

  .weekday-row strong {
    font-size: 0.7rem;
  }

  .calendar-view {
    padding: 0.25rem;
  }

  .calendar-header {
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  .calendar-header h2 {
    font-size: 1.25rem;
    margin: 0;
  }

  .month-navigation {
    gap: 0.5rem;
  }

  .nav-button {
    padding: 0.375rem 0.75rem;
    font-size: 0.75rem;
  }

  .current-month {
    font-size: 0.875rem;
    min-width: 140px;
  }

  .calendar-container {
    border-radius: 8px;
  }

  .day-header {
    padding: 0.375rem 0.125rem;
    font-size: 0.625rem;
    font-weight: 700;
  }

  .calendar-day {
    min-height: 55px;
    padding: 0.125rem;
  }

  .day-number {
    font-size: 0.75rem;
    margin-bottom: 0.0625rem;
  }

  .trades-summary {
    font-size: 0.625rem;
    margin-bottom: 0.125rem;
  }

  .trade-count {
    font-size: 0.5rem;
    margin-bottom: 0.0625rem;
    line-height: 1.1;
  }

  .daily-pnl {
    font-size: 0.625rem;
    font-weight: 600;
    padding: 0.0625rem 0.125rem;
  }

  .trade-details-modal {
    margin: 0.25rem;
    max-height: 95vh;
    border-radius: 8px;
  }

  .modal-header {
    padding: 1rem;
  }

  .modal-header h3 {
    font-size: 1rem;
  }

  .modal-content {
    padding: 1rem;
  }

  .day-summary {
    flex-direction: column;
    gap: 0.75rem;
    padding: 0.75rem;
    margin-bottom: 1rem;
  }

  .summary-item .label {
    font-size: 0.75rem;
  }

  .summary-item .value {
    font-size: 1rem;
  }

  .trade-detail-item {
    padding: 0.75rem;
    margin-bottom: 0.5rem;
  }

  .trade-symbol {
    font-size: 0.875rem;
  }

  .trade-type {
    font-size: 0.625rem;
    padding: 0.125rem 0.25rem;
  }

  .trade-prices {
    font-size: 0.75rem;
  }

  .trade-pnl {
    font-size: 0.875rem;
  }
}

.calendar-header h2 {
  font-size: 1.15rem;
  color: var(--fg-242424);
  font-weight: 650;
}

.month-navigation {
  gap: 0.4rem;
}

.current-month {
  min-width: 7.8rem;
  font-size: 0.88rem;
  color: var(--fg-262626);
}

.calendar-container {
  overflow-x: auto;
  overflow-y: hidden;
}

.calendar-grid {
  grid-template-columns: repeat(7, minmax(0, 1fr)) minmax(4.5rem, 0.55fr);
  gap: 0.25rem;
  padding: 0.5rem;
}

.day-header {
  min-height: 1.45rem;
  padding: 0.2rem 0.4rem;
  border: 0;
  background: var(--bg-ffffff);
  font-size: 0.68rem;
  font-weight: 500;
  text-align: left;
}

.week-header {
  text-align: right;
}

.calendar-day {
  display: flex;
  min-width: 0;
  min-height: 4.2rem;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.15rem;
  padding: 0.4rem;
  border: 1px solid transparent;
  border-radius: 0.35rem;
  background: var(--bg-f7f7f7);
  cursor: default;
}

.calendar-day.has-trades:hover {
  transform: none;
  box-shadow: none;
  filter: brightness(0.97);
}

.calendar-day.other-month {
  background: var(--bg-f7f7f7);
}

.calendar-day.today {
  border: 1px solid #6b91e5;
  background: var(--bg-f7f7f7);
  box-shadow: inset 0 0 0 1px #6b91e5;
}

.calendar-day.profit-day {
  border-color: var(--bd-d3ead5);
  background: var(--bg-e0f0e0);
}

.calendar-day.profit-day:hover {
  background: var(--bg-e0f0e0);
}

.calendar-day.loss-day {
  border-color: var(--bd-f0d7d4);
  background: var(--bg-f9e3e0);
}

.calendar-day.loss-day:hover {
  background: var(--bg-f9e3e0);
}

.calendar-day.neutral-day {
  border-color: var(--bd-e5e7eb);
  background: var(--bg-f4f4f4);
}

.calendar-day.neutral-day:hover {
  background: var(--bg-f4f4f4);
}

.day-number {
  margin: 0;
  font-size: 0.68rem;
  font-weight: 500;
}

.daily-pnl {
  padding: 0;
  font-size: 0.78rem;
}

.trade-count {
  margin: 0;
  font-size: 0.66rem;
  font-weight: 400;
}

@media (max-width: 768px) {
  .calendar-header {
    align-items: stretch;
  }

  .calendar-toolbar {
    justify-content: flex-start;
  }

  .calendar-grid {
    min-width: 680px;
  }

  .day-header {
    padding: 0.2rem;
    font-size: 0.68rem;
  }

  .calendar-day {
    min-height: 4.2rem;
    padding: 0.35rem;
  }

  .day-number {
    font-size: 0.68rem;
  }

  .daily-pnl {
    font-size: 0.72rem;
  }

  .trade-count {
    font-size: 0.62rem;
  }

  .filter-panel {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .metric-grid-primary,
  .metric-grid-secondary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .additional-insights-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .calendar-view {
    padding: 0.5rem;
  }

  .calendar-toolbar {
    gap: 0.35rem;
  }

  .account-select select {
    min-width: 7.5rem;
  }

  .performance-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .metric-grid-primary,
  .metric-grid-secondary {
    grid-template-columns: 1fr;
  }

  .calendar-footer {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.35rem;
  }
}
</style>
