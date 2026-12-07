<template>
  <div class="calendar-view">
    <div class="calendar-header">
      <h2>Calendar View</h2>
      <div class="month-navigation">
        <button class="nav-button" :disabled="isLoading" @click="goToPreviousMonth">
          ← Previous
        </button>
        <span class="current-month">{{ currentMonthName }} {{ currentYear }}</span>
        <button class="nav-button" :disabled="isLoading" @click="goToNextMonth">
          Next →
        </button>
      </div>
    </div>

    <!-- Monthly Total P&L Summary -->
    <div v-if="!isLoading && !error && calendarData.length > 0" class="monthly-summary">
      <div class="total-pnl-card">
        <div class="total-pnl-label">Monthly Total P&L</div>
        <div
          class="total-pnl-amount"
          :class="{
            'profit': monthlyTotalPnL > 0,
            'loss': monthlyTotalPnL < 0,
            'neutral': monthlyTotalPnL === 0
          }"
        >
          {{ monthlyTotalPnL >= 0 ? '+' : '' }}{{ currencySymbol }}{{ formatCurrency(Math.abs(monthlyTotalPnL)) }}
        </div>
        <div class="monthly-stats">
          <span class="stat-item">{{ totalTradingDays }} trading days</span>
          <span class="stat-item">{{ totalTrades }} trades</span>
          <span class="stat-item win">{{ winCount }} wins</span>
          <span class="stat-item loss">{{ lossCount }} losses</span>
          <span class="stat-item">{{ winRate }}% win rate</span>
        </div>
      </div>
    </div>

    <section v-if="!isLoading && !error" class="insights-section" aria-labelledby="insights-title">
      <h3 id="insights-title">Calendar Insights</h3>

      <div class="insights-grid">
        <article class="insight-card weekly-insight">
          <h4>Weekly P&amp;L</h4>
          <p v-if="weeklyTotals.length === 0" class="empty-insight">No weekly trading activity this month.</p>
          <div v-else class="weekly-list">
            <div v-for="week in weeklyTotals" :key="week.label" class="weekly-row">
              <span>{{ week.label }}</span>
              <span class="weekly-session-count">{{ week.sessions }} trading day{{ week.sessions !== 1 ? 's' : '' }}</span>
              <strong :class="pnlClass(week.pnl)">{{ formatSignedCurrency(week.pnl) }}</strong>
            </div>
          </div>
        </article>

        <article class="insight-card curve-insight">
          <h4>Daily P&amp;L Curve</h4>
          <p class="insight-caption">Cumulative P&amp;L across this month's trading days</p>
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
          <h4>Recurring Weekday Patterns</h4>
          <p class="insight-caption">Trailing 12 months · requires 3 or more trading sessions to flag a pattern</p>
          <p v-if="weekdayHistoryError" class="insight-error" role="alert">{{ weekdayHistoryError }}</p>
          <p v-else-if="weekdayHistoryLoading" class="empty-insight">Loading historical weekday data...</p>
          <div v-else-if="!weekdayHistory.length" class="empty-insight">Not enough historical data yet.</div>
          <div v-else class="weekday-list">
            <div v-for="day in weekdayInsights" :key="day.name" class="weekday-row">
              <span class="weekday-name">{{ day.name }}</span>
              <span class="weekday-sessions">{{ day.sessions }} sessions</span>
              <span
                v-if="day.sessions >= 3"
                class="weekday-badge"
                :class="day.avgPnL > 0 ? 'profit' : day.avgPnL < 0 ? 'loss' : 'neutral'"
              >
                {{ day.avgPnL > 0 ? 'Profitable' : day.avgPnL < 0 ? 'Losing' : 'Flat' }}
              </span>
              <span v-else class="weekday-badge neutral">Building sample</span>
              <strong :class="pnlClass(day.avgPnL)">{{ formatSignedCurrency(day.avgPnL) }}<small>/session</small></strong>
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
    </section>

    <div v-if="isLoading" class="loading-state">
      <p>Loading calendar data...</p>
    </div>

    <div v-else-if="error" class="error-state">
      <p>{{ error }}</p>
      <button class="retry-button" @click="retryCalendar">Retry</button>
    </div>

    <div v-else class="calendar-container">
      <div class="calendar-grid">
        <!-- Day headers -->
        <div v-for="day in dayHeaders" :key="day" class="day-header">
          {{ day }}
        </div>

        <!-- Calendar days -->
        <div
          v-for="day in calendarDays"
          :key="day.date"
          class="calendar-day"
          :class="{
            'other-month': !day.isCurrentMonth,
            'has-trades': day.trades && day.trades.length > 0,
            'today': day.isToday,
            'profit-day': day.trades && day.trades.length > 0 && day.totalPnL > 0,
            'loss-day': day.trades && day.trades.length > 0 && day.totalPnL < 0,
            'neutral-day': day.trades && day.trades.length > 0 && day.totalPnL === 0
          }"
          :role="day.trades.length > 0 ? 'button' : null"
          :tabindex="day.trades.length > 0 ? 0 : -1"
          :aria-label="dayAriaLabel(day)"
          @click="showTradeDetails(day)"
          @keydown.enter.prevent="showTradeDetails(day)"
          @keydown.space.prevent="showTradeDetails(day)"
        >
          <div class="day-number">{{ day.dayNumber }}</div>

          <div v-if="day.trades && day.trades.length > 0" class="trades-summary">
            <div class="trade-count">{{ day.trades.length }} trade{{ day.trades.length !== 1 ? 's' : '' }}</div>
            <div
              class="daily-pnl"
              :class="{
                'profit': day.totalPnL > 0,
                'loss': day.totalPnL < 0,
                'neutral': day.totalPnL === 0
              }"
            >
              {{ day.totalPnL >= 0 ? '+' : '' }}{{ currencySymbol }}{{ formatCurrency(Math.abs(day.totalPnL)) }}
            </div>
          </div>
        </div>
      </div>
    </div>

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
                {{ selectedDay.totalPnL >= 0 ? '+' : '' }}{{ currencySymbol }}{{ formatCurrency(Math.abs(selectedDay.totalPnL)) }}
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
                <span>Entry: {{ currencySymbol }}{{ formatCurrency(trade.entryPrice) }}</span>
                <span>Exit: {{ trade.exitPrice ? `${currencySymbol}${formatCurrency(trade.exitPrice)}` : 'Open' }}</span>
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
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCalendar } from '@/composables/useCalendar'
import { useProfiles } from '@/composables/useProfiles'
import { formatToISODate } from '@/utils/dateUtils'

const { currencySymbol } = useProfiles()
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
  retryCalendar
} = useCalendar()

// Selected day for details modal
const selectedDay = ref(null)

// Day headers for the calendar
const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Current month name
const currentMonthName = computed(() => {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]
  return monthNames[currentMonth.value]
})

// Monthly totals
const monthlyTotalPnL = computed(() => {
  return calendarData.value.reduce((sum, trade) => sum + (trade.pnlAmount || 0), 0)
})

const totalTrades = computed(() => {
  return calendarData.value.length
})

const totalTradingDays = computed(() => {
  const tradingDays = new Set()
  calendarData.value.forEach(trade => {
    const tradeDate = formatToISODate(trade.entryDate)
    if (tradeDate) {
      tradingDays.add(tradeDate)
    }
  })
  return tradingDays.size
})

const winCount = computed(() => {
  return calendarData.value.filter(trade => (trade.pnlAmount || 0) > 0).length
})

const lossCount = computed(() => {
  return calendarData.value.filter(trade => (trade.pnlAmount || 0) < 0).length
})

const winRate = computed(() => {
  if (totalTrades.value === 0) return 0
  return Math.round((winCount.value / totalTrades.value) * 100)
})

const weeklyTotals = computed(() => {
  const weeks = []
  for (let index = 0; index < calendarDays.value.length; index += 7) {
    const days = calendarDays.value.slice(index, index + 7).filter(day => day.isCurrentMonth)
    if (!days.length) continue

    const tradingDays = days.filter(day => day.trades.length > 0)
    const firstDate = new Date(`${days[0].date}T12:00:00`)
    const lastDate = new Date(`${days[days.length - 1].date}T12:00:00`)
    weeks.push({
      label: `${firstDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}–${lastDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
      sessions: tradingDays.length,
      pnl: tradingDays.reduce((sum, day) => sum + day.totalPnL, 0)
    })
  }
  return weeks
})

const dailyPnlCurve = computed(() => {
  const tradingDays = calendarDays.value.filter(day => day.isCurrentMonth && day.trades.length > 0)
  let cumulativePnL = 0
  const values = tradingDays.map(day => {
    cumulativePnL += day.totalPnL
    return { date: day.date, dailyPnL: day.totalPnL, cumulativePnL }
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

const weekdayInsights = computed(() => {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const stats = names.map(name => ({ name, dates: new Map() }))

  weekdayHistory.value.forEach(trade => {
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
    return {
      name: day.name,
      sessions,
      avgPnL: sessions ? totalPnL / sessions : 0
    }
  })
})

const intradayPatterns = computed(() => {
  const hourlyStats = new Map()
  calendarData.value.forEach(trade => {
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
  return patterns.map(pattern => ({
    ...pattern,
    width: Math.max(4, (Math.abs(pattern.pnl) / maxPnL) * 100)
  }))
})

// Calendar days with trade data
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
    const dayTrades = calendarData.value.filter(trade => {
      const tradeDate = formatToISODate(trade.entryDate)
      return tradeDate === dateStr
    })

    const totalPnL = dayTrades.reduce((sum, trade) => sum + getTradePnL(trade), 0)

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

// Helper functions
const formatCurrency = (amount) => {
  return Math.abs(amount).toLocaleString('en-IN')
}

const getTradePnL = (trade) => {
  const pnl = Number(trade.pnlAmount ?? trade.pnl ?? 0)
  return Number.isFinite(pnl) ? pnl : 0
}

const formatSignedCurrency = (amount) =>
  `${amount > 0 ? '+' : amount < 0 ? '−' : ''}${currencySymbol.value}${formatCurrency(amount)}`

const pnlClass = (amount) => amount > 0 ? 'profit' : amount < 0 ? 'loss' : 'neutral'

const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00`

const getTradeType = (trade) => trade.type || trade.tradeType || ''

const formatDate = (dateString) => {
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

const showTradeDetails = (day) => {
  if (day.trades.length > 0) selectedDay.value = day
}

const dayAriaLabel = (day) => {
  const date = formatDate(day.date)
  return day.trades.length
    ? `${date}, ${day.trades.length} trades, ${formatSignedCurrency(day.totalPnL)}`
    : date
}

const closeTradeDetails = () => {
  selectedDay.value = null
}

const goToTradeHistory = (date) => {
  closeTradeDetails()
  router.push({ name: 'TradeHistory', query: { date } })
}

onMounted(() => {
  initializeCalendar()
})
</script>

<style scoped>
.calendar-view {
  padding: 1rem;
  max-width: 1200px;
  margin: 0 auto;
}

.calendar-header {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 2rem;
  align-items: center;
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
  color: #374151;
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
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.insight-card h4 {
  margin: 0 0 0.35rem;
  color: #374151;
  font-size: 1rem;
}

.insight-caption {
  margin: 0 0 0.75rem;
  color: #6b7280;
  font-size: 0.8rem;
}

.empty-insight,
.insight-error {
  margin: 0.75rem 0 0;
  color: #6b7280;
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
  border-top: 1px solid #f3f4f6;
  font-size: 0.875rem;
}

.weekly-row:first-child,
.weekday-row:first-child {
  border-top: 0;
}

.weekly-session-count,
.weekday-sessions {
  color: #6b7280;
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
  color: #15803d;
}

.weekly-row strong.loss,
.weekday-row strong.loss,
.intraday-row strong.loss {
  color: #b91c1c;
}

.weekly-row strong.neutral,
.weekday-row strong.neutral,
.intraday-row strong.neutral {
  color: #6b7280;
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
  background: #dcfce7;
  color: #166534;
}

.weekday-badge.loss {
  background: #fee2e2;
  color: #991b1b;
}

.weekday-badge.neutral {
  background: #f3f4f6;
  color: #6b7280;
}

.weekday-row strong small {
  margin-left: 0.2rem;
  color: #6b7280;
  font-weight: 400;
}

.pnl-chart {
  display: block;
  width: 100%;
  min-height: 120px;
  overflow: visible;
}

.chart-zero-line {
  stroke: #d1d5db;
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
  fill: #fff;
  stroke: #2563eb;
  stroke-width: 2;
}

.chart-axis-labels {
  display: flex;
  justify-content: space-between;
  color: #6b7280;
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
  color: #6b7280;
  font-size: 0.75rem;
}

.intraday-track {
  height: 0.65rem;
  overflow: hidden;
  background: #f3f4f6;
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
  background: #ffffff;
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb;
  text-align: center;
  min-width: 280px;
}

.total-pnl-label {
  font-size: 0.875rem;
  font-weight: 500;
  color: #6b7280;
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
  color: #6b7280;
}

.monthly-stats {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  color: #6b7280;
  flex-wrap: wrap;
}

@media (min-width: 640px) {
  .monthly-stats {
    gap: 1rem;
  }
}

.stat-item {
  background: #f3f4f6;
  padding: 0.25rem 0.75rem;
  border-radius: 20px;
  font-weight: 500;
}

.stat-item.win {
  background: #d1fae5;
  color: #065f46;
}

.stat-item.loss {
  background: #fee2e2;
  color: #991b1b;
}

.calendar-header h2 {
  margin: 0;
  font-size: 1.5rem;
  color: #374151;
  font-weight: 600;
}

.month-navigation {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.nav-button {
  padding: 0.5rem 1rem;
  background: #f3f4f6;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.nav-button:hover:not(:disabled) {
  background: #e5e7eb;
}

.nav-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.current-month {
  font-size: 1.125rem;
  font-weight: 600;
  color: #374151;
  min-width: 200px;
  text-align: center;
}

.loading-state, .error-state {
  text-align: center;
  padding: 3rem;
  color: #6b7280;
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
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  border: 1px solid #e5e7eb;
  overflow: hidden;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
}

.day-header {
  background: #f9fafb;
  padding: 0.75rem;
  text-align: center;
  font-weight: 600;
  color: #6b7280;
  border-bottom: 1px solid #e5e7eb;
  font-size: 0.875rem;
}

.calendar-day {
  border-right: 1px solid #e5e7eb;
  border-bottom: 1px solid #e5e7eb;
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
  background: #f9fafb;
}

.calendar-day:focus-visible {
  z-index: 1;
  outline: 3px solid #2563eb;
  outline-offset: -3px;
}

.calendar-day.other-month {
  background: #f9fafb;
  color: #9ca3af;
}

.calendar-day.today {
  background: #eff6ff;
  border: 2px solid #3b82f6;
}

.calendar-day.has-trades {
  cursor: pointer;
  border: 1px solid #d1d5db;
}

.calendar-day.has-trades:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.calendar-day.profit-day {
  background: #f0fdf4;
  border: 1px solid #22c55e;
}

.calendar-day.profit-day:hover {
  background: #dcfce7;
}

.calendar-day.loss-day {
  background: #fef2f2;
  border: 1px solid #ef4444;
}

.calendar-day.loss-day:hover {
  background: #fee2e2;
}

.calendar-day.neutral-day {
  background: #f9fafb;
  border: 1px solid #9ca3af;
}

.calendar-day.neutral-day:hover {
  background: #f3f4f6;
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
  color: #6b7280;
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
  color: #15803d;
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
  color: #6b7280;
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
  background: white;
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
  border-bottom: 1px solid #e5e7eb;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.25rem;
  color: #374151;
}

.close-button {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #6b7280;
  padding: 0.25rem;
}

.close-button:hover {
  color: #374151;
}

.modal-content {
  padding: 1.5rem;
}

.day-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: #f9fafb;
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
  color: #6b7280;
}

.summary-item .value {
  font-weight: 600;
  font-size: 1.125rem;
}

.summary-item .value.profit {
  color: #16a34a;
}

.summary-item .value.loss {
  color: #dc2626;
}

.summary-item .value.neutral {
  color: #6b7280;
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
  background: #f9fafb;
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
  color: #374151;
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
  color: #16a34a;
}

.trade-type.sell {
  background: rgba(239, 68, 68, 0.1);
  color: #dc2626;
}

.trade-prices {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.5rem;
  color: #6b7280;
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
  border-top: 1px solid #e5e7eb;
  color: #4b5563;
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
  color: #6b7280;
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
</style>
