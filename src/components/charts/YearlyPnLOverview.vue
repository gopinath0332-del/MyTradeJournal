<template>
  <div class="yearly-pnl-overview">
    <div v-if="effectiveLoading" class="overview-loading">
      <div class="spinner" />
      <span>Loading multi-year P&L overview...</span>
    </div>

    <div v-else-if="loadError" class="overview-error">
      <span>{{ loadError }}</span>
      <button v-if="!props.trades" class="retry-btn" @click="fetchAllTrades">Retry</button>
    </div>

    <div v-else-if="yearSummaries.length === 0" class="overview-empty">
      <span>No trading data available yet.</span>
    </div>

    <div v-else class="overview-grid">
      <!-- Left Panel: Year Hit/Miss & Profit/Loss Bars -->
      <section class="overview-card">
        <header class="card-header">
          <div class="card-title-group">
            <h3 class="card-title">Year</h3>
          </div>
        </header>

        <div class="year-rows">
          <div
            v-for="row in yearSummaries"
            :key="row.year"
            class="year-row"
          >
            <span class="year-label">{{ row.year }}</span>

            <!-- Hit / Miss Bar -->
            <div class="metric-block">
              <div class="metric-labels">
                <span class="label-hit">Hit {{ row.hits }}</span>
                <span class="label-miss">Miss {{ row.misses }}</span>
              </div>
              <div class="dual-bar" :title="`Win rate: ${row.winRate.toFixed(1)}% (${row.hits}W / ${row.misses}L)`">
                <div
                  v-if="row.hits > 0"
                  class="bar-segment bar-hit"
                  :style="{ width: `${row.hitPct}%` }"
                />
                <div
                  v-if="row.misses > 0"
                  class="bar-segment bar-miss"
                  :style="{ width: `${row.missPct}%` }"
                />
                <div
                  v-if="row.hits === 0 && row.misses === 0"
                  class="bar-segment bar-empty"
                  style="width: 100%"
                />
              </div>
            </div>

            <!-- Gross Profit / Gross Loss Bar -->
            <div class="metric-block">
              <div class="metric-labels">
                <span class="label-profit">{{ formatAmount(row.grossProfit) }}</span>
                <span class="label-loss">−{{ formatAmount(row.grossLoss) }}</span>
              </div>
              <div
                class="dual-bar"
                :title="`Net P&L: ${row.netPnL >= 0 ? '+' : '−'}${formatAmount(Math.abs(row.netPnL))}`"
              >
                <div
                  v-if="row.grossProfit > 0"
                  class="bar-segment bar-profit"
                  :style="{ width: `${row.profitPct}%` }"
                />
                <div
                  v-if="row.grossLoss > 0"
                  class="bar-segment bar-loss"
                  :style="{ width: `${row.lossPct}%` }"
                />
                <div
                  v-if="row.grossProfit === 0 && row.grossLoss === 0"
                  class="bar-segment bar-empty"
                  style="width: 100%"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Right Panel: Monthly Profit/Loss Tile Heatmap -->
      <section class="overview-card">
        <header class="card-header">
          <div class="card-title-group">
            <span class="legend-square" aria-hidden="true" />
            <h3 class="card-title">Profit Loss</h3>
          </div>
          <span class="card-subtitle">Click a tile for monthly breakdown</span>
        </header>

        <div class="heatmap-scroll">
          <div class="tile-matrix">
            <div
              v-for="row in yearSummaries"
              :key="`grid-${row.year}`"
              class="tile-row"
            >
              <span class="tile-year-label">{{ row.year }}</span>
              <div class="tile-cells">
                <div
                  v-for="(cell, monthIdx) in row.months"
                  :key="`${row.year}-${monthIdx}`"
                  class="pnl-tile"
                  :class="{
                    'has-trades': cell !== null,
                    'is-selected': selectedMonthKey === `${row.year}-${monthIdx}`
                  }"
                  :style="getTileStyle(cell)"
                  @mouseenter="onTileHover($event, row.year, monthIdx, cell)"
                  @mouseleave="onTileLeave"
                  @click="cell && openMonthModal(row.year, monthIdx, cell)"
                />
              </div>
            </div>

            <!-- Month Footer Labels -->
            <div class="tile-footer-row">
              <span class="tile-year-spacer" />
              <div class="tile-month-labels">
                <span v-for="m in monthLabels" :key="m" class="tile-month-label">{{ m }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- Floating Hover Tooltip -->
    <div
      v-if="tooltip.visible"
      class="tile-tooltip"
      :style="{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }"
    >
      <div class="tooltip-title">{{ tooltip.title }}</div>
      <div v-if="tooltip.hasTrades" class="tooltip-body">
        <div class="tooltip-pnl" :class="tooltip.pnl >= 0 ? 'positive' : 'negative'">
          {{ tooltip.pnl >= 0 ? '+' : '−' }}{{ formatAmount(Math.abs(tooltip.pnl)) }}
        </div>
        <div class="tooltip-meta">
          {{ tooltip.trades }} {{ tooltip.trades === 1 ? 'trade' : 'trades' }} ({{ tooltip.hits }}W / {{ tooltip.misses }}L)
        </div>
      </div>
      <div v-else class="tooltip-empty">No trades</div>
    </div>

    <!-- Detailed Monthly Breakdown Modal -->
    <div
      v-if="selectedMonthDetail"
      class="month-modal-backdrop"
      @click.self="closeMonthModal"
    >
      <div
        class="month-modal-card"
        :class="{
          'profitable': selectedMonthDetail.totalPnL > 0,
          'loss': selectedMonthDetail.totalPnL < 0
        }"
        role="dialog"
        aria-modal="true"
      >
        <div class="month-modal-header">
          <div>
            <h4 class="month-modal-title">{{ selectedMonthDetail.monthName }} {{ selectedMonthDetail.year }}</h4>
            <span class="month-trade-count">{{ selectedMonthDetail.totalTrades }} {{ selectedMonthDetail.totalTrades === 1 ? 'trade' : 'trades' }}</span>
          </div>
          <button
            type="button"
            class="month-modal-close"
            aria-label="Close monthly breakdown"
            @click="closeMonthModal"
          >
            ✕
          </button>
        </div>

        <div class="monthly-stats">
          <div class="monthly-stat">
            <span class="stat-label">P&amp;L:</span>
            <span
              class="stat-value"
              :class="{ 'positive': selectedMonthDetail.totalPnL > 0, 'negative': selectedMonthDetail.totalPnL < 0 }"
            >
              {{ formatSignedCurrency(selectedMonthDetail.totalPnL, 2) }}
            </span>
          </div>
          <div class="monthly-stat">
            <span class="stat-label">Win Rate:</span>
            <span class="stat-value">{{ selectedMonthDetail.winRate }}%</span>
          </div>
          <div class="monthly-stat">
            <span class="stat-label">Avg P&amp;L:</span>
            <span
              class="stat-value"
              :class="{ 'positive': selectedMonthDetail.avgPnL > 0, 'negative': selectedMonthDetail.avgPnL < 0 }"
            >
              {{ formatSignedCurrency(selectedMonthDetail.avgPnL, 0) }}
            </span>
          </div>
          <div class="monthly-stat">
            <span class="stat-label">R:R Ratio:</span>
            <span
              class="stat-value"
              :class="{
                'positive': selectedMonthDetail.riskRewardRatio >= 1,
                'neutral': selectedMonthDetail.riskRewardRatio < 1 && selectedMonthDetail.riskRewardRatio > 0
              }"
            >
              {{ selectedMonthDetail.riskRewardRatio > 0 ? selectedMonthDetail.riskRewardRatio.toFixed(2) : 'N/A' }}
            </span>
          </div>
          <div class="monthly-stat">
            <span class="stat-label">Funding:</span>
            <span
              class="stat-value"
              :class="{ 'positive': selectedMonthDetail.totalFunding > 0, 'negative': selectedMonthDetail.totalFunding < 0 }"
            >
              {{ formatSignedCurrency(selectedMonthDetail.totalFunding, 0) }}
            </span>
          </div>
          <div class="monthly-stat">
            <span class="stat-label">Interest Paid:</span>
            <span class="stat-value negative">
              {{ formatSignedCurrency(selectedMonthDetail.totalInterestPaid, 0) }}
            </span>
          </div>
          <div class="monthly-stat">
            <span class="stat-label">Trading Fees:</span>
            <span class="stat-value negative">
              {{ formatSignedCurrency(selectedMonthDetail.totalTradingFees, 0) }}
            </span>
          </div>

          <div v-if="Object.keys(selectedMonthDetail.remarksCount).length > 0" class="remarks-section">
            <div class="remarks-header">
              <span class="stat-label">Remarks:</span>
            </div>
            <div class="remarks-list">
              <div
                v-for="(count, remark) in selectedMonthDetail.remarksCount"
                :key="remark"
                class="remark-item"
              >
                <span class="remark-name">{{ remark }}:</span>
                <span class="remark-count">{{ count }}</span>
              </div>
            </div>
          </div>

          <div class="win-loss-breakdown">
            <span class="wins">{{ selectedMonthDetail.winningTrades }}W</span>
            <span class="losses">{{ selectedMonthDetail.losingTrades }}L</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { Trade } from '@/types'
import { pnlDate } from '@/utils/tradeCalc'
import { tradeService } from '@/firebase/tradeService'
import { useProfiles } from '@/composables/useProfiles'
import { logger } from '@/utils/logger'

const props = defineProps<{
  trades?: Trade[]
  isLoading?: boolean
}>()

const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const fullMonthNames = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

const { currencySymbol, activeProfileId } = useProfiles()

const fetchedTrades = ref<Trade[]>([])
const isFetching = ref(false)
const loadError = ref<string | null>(null)

const effectiveTrades = computed<Trade[]>(() => {
  return props.trades !== undefined ? props.trades : fetchedTrades.value
})

const effectiveLoading = computed<boolean>(() => {
  return props.isLoading || (props.trades === undefined && isFetching.value)
})

const fetchAllTrades = async() => {
  if (props.trades !== undefined) return
  isFetching.value = true
  loadError.value = null
  try {
    fetchedTrades.value = await tradeService.getAllTrades()
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load trades'
    loadError.value = message
    logger.error('Failed to fetch trades for YearlyPnLOverview', 'YearlyPnLOverview', err)
  } finally {
    isFetching.value = false
  }
}

onMounted(() => {
  if (props.trades === undefined) {
    fetchAllTrades()
  }
})

watch(activeProfileId, () => {
  if (props.trades === undefined) {
    fetchAllTrades()
  }
})

interface MonthSummary {
  pnl: number
  trades: number
  hits: number
  misses: number
  tradesList: Trade[]
}

interface YearSummary {
  year: number
  hits: number
  misses: number
  winRate: number
  hitPct: number
  missPct: number
  grossProfit: number
  grossLoss: number
  netPnL: number
  profitPct: number
  lossPct: number
  months: (MonthSummary | null)[]
}

const getTradePnL = (trade: Trade): number => {
  return trade.pnlAmount ?? trade.pnl ?? 0
}

const yearSummaries = computed<YearSummary[]>(() => {
  const trades = effectiveTrades.value
  if (!trades.length) return []

  const yearMap = new Map<
    number,
    {
      hits: number
      misses: number
      grossProfit: number
      grossLoss: number
      months: (MonthSummary | null)[]
    }
  >()

  for (const trade of trades) {
    if (!pnlDate(trade)) continue
    const date = new Date(pnlDate(trade))
    if (Number.isNaN(date.getTime())) continue

    const year = date.getFullYear()
    const month = date.getMonth()
    const pnl = getTradePnL(trade)

    if (!yearMap.has(year)) {
      yearMap.set(year, {
        hits: 0,
        misses: 0,
        grossProfit: 0,
        grossLoss: 0,
        months: Array.from({ length: 12 }, () => null)
      })
    }

    const entry = yearMap.get(year)!
    if (pnl > 0) {
      entry.hits += 1
      entry.grossProfit += pnl
    } else if (pnl < 0) {
      entry.misses += 1
      entry.grossLoss += Math.abs(pnl)
    }

    const existingMonth = entry.months[month]
    if (!existingMonth) {
      entry.months[month] = {
        pnl,
        trades: 1,
        hits: pnl > 0 ? 1 : 0,
        misses: pnl < 0 ? 1 : 0,
        tradesList: [trade]
      }
    } else {
      existingMonth.pnl += pnl
      existingMonth.trades += 1
      if (pnl > 0) existingMonth.hits += 1
      else if (pnl < 0) existingMonth.misses += 1
      existingMonth.tradesList.push(trade)
    }
  }

  return Array.from(yearMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([year, data]) => {
      const totalDecisions = data.hits + data.misses
      const hitPct = totalDecisions > 0 ? (data.hits / totalDecisions) * 100 : 0
      const missPct = totalDecisions > 0 ? (data.misses / totalDecisions) * 100 : 0

      const totalMagnitude = data.grossProfit + data.grossLoss
      const profitPct = totalMagnitude > 0 ? (data.grossProfit / totalMagnitude) * 100 : 0
      const lossPct = totalMagnitude > 0 ? (data.grossLoss / totalMagnitude) * 100 : 0

      return {
        year,
        hits: data.hits,
        misses: data.misses,
        winRate: hitPct,
        hitPct,
        missPct,
        grossProfit: data.grossProfit,
        grossLoss: data.grossLoss,
        netPnL: data.grossProfit - data.grossLoss,
        profitPct,
        lossPct,
        months: data.months
      }
    })
})

const maxAbsMonthlyPnL = computed(() => {
  let maxVal = 0
  for (const row of yearSummaries.value) {
    for (const m of row.months) {
      if (m) {
        const abs = Math.abs(m.pnl)
        if (abs > maxVal) maxVal = abs
      }
    }
  }
  return maxVal || 1
})

const getTileStyle = (cell: MonthSummary | null) => {
  if (!cell) {
    return { backgroundColor: 'var(--bg-f1f5f9)' }
  }
  if (cell.pnl === 0) {
    return { backgroundColor: 'var(--bg-cbd5e1)' }
  }
  const intensity = Math.min(1, Math.abs(cell.pnl) / maxAbsMonthlyPnL.value)
  const alpha = 0.25 + intensity * 0.7
  if (cell.pnl > 0) {
    return { backgroundColor: `rgba(16, 185, 129, ${alpha.toFixed(2)})` }
  }
  return { backgroundColor: `rgba(239, 68, 68, ${alpha.toFixed(2)})` }
}

const formatAmount = (amount: number): string => {
  const symbol = currencySymbol.value || '₹'
  const locale = symbol === '₹' ? 'en-IN' : 'en-US'
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount)
  return `${symbol}${formatted}`
}

const tooltip = ref({
  visible: false,
  x: 0,
  y: 0,
  title: '',
  hasTrades: false,
  pnl: 0,
  trades: 0,
  hits: 0,
  misses: 0
})

const onTileHover = (
  event: MouseEvent,
  year: number,
  monthIdx: number,
  cell: MonthSummary | null
) => {
  const target = event.currentTarget as HTMLElement | null
  if (!target) return
  const rect = target.getBoundingClientRect()

  tooltip.value = {
    visible: true,
    x: rect.left + rect.width / 2,
    y: rect.top - 8,
    title: `${monthLabels[monthIdx]} ${year}`,
    hasTrades: cell !== null,
    pnl: cell?.pnl ?? 0,
    trades: cell?.trades ?? 0,
    hits: cell?.hits ?? 0,
    misses: cell?.misses ?? 0
  }
}

const formatSignedCurrency = (amount: number, decimals = 0): string => {
  const symbol = currencySymbol.value || '₹'
  const locale = symbol === '₹' ? 'en-IN' : 'en-US'
  const absFormatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(Math.abs(amount))
  const sign = amount < 0 ? '−' : amount > 0 ? '+' : ''
  return `${sign}${symbol}${absFormatted}`
}

interface MonthDetail {
  year: number
  monthName: string
  totalTrades: number
  winningTrades: number
  losingTrades: number
  totalPnL: number
  winRate: number
  avgPnL: number
  riskRewardRatio: number
  totalFunding: number
  totalInterestPaid: number
  totalTradingFees: number
  remarksCount: Record<string, number>
}

const selectedMonthKey = ref<string | null>(null)
const selectedMonthDetail = ref<MonthDetail | null>(null)

const openMonthModal = (year: number, monthIdx: number, cell: MonthSummary) => {
  tooltip.value.visible = false
  selectedMonthKey.value = `${year}-${monthIdx}`

  const trades = cell.tradesList
  const totalPnL = trades.reduce((sum, t) => sum + getTradePnL(t), 0)
  const winningTrades = trades.filter(t => getTradePnL(t) > 0).length
  const losingTrades = trades.filter(t => getTradePnL(t) < 0).length

  const totalWins = trades
    .filter(t => getTradePnL(t) > 0)
    .reduce((sum, t) => sum + getTradePnL(t), 0)
  const totalLosses = Math.abs(
    trades
      .filter(t => getTradePnL(t) < 0)
      .reduce((sum, t) => sum + getTradePnL(t), 0)
  )

  const avgWin = winningTrades > 0 ? totalWins / winningTrades : 0
  const avgLoss = losingTrades > 0 ? totalLosses / losingTrades : 0
  const riskRewardRatio = avgLoss > 0 ? avgWin / avgLoss : 0

  const remarksCount: Record<string, number> = {}
  for (const t of trades) {
    if (t.remarks && t.remarks.trim()) {
      const remark = t.remarks.trim()
      remarksCount[remark] = (remarksCount[remark] || 0) + 1
    }
  }

  selectedMonthDetail.value = {
    year,
    monthName: fullMonthNames[monthIdx] || monthLabels[monthIdx] || '',
    totalTrades: trades.length,
    winningTrades,
    losingTrades,
    totalPnL,
    winRate: trades.length > 0 ? Math.round((winningTrades / trades.length) * 100) : 0,
    avgPnL: trades.length > 0 ? Math.round(totalPnL / trades.length) : 0,
    riskRewardRatio,
    totalFunding: Math.round(trades.reduce((sum, t) => sum + (t.fundingCharge || 0), 0)),
    totalInterestPaid: Math.round(trades.reduce((sum, t) => sum + (t.interestPaid || 0), 0)),
    totalTradingFees: Math.round(trades.reduce((sum, t) => sum + (t.tradingCharge || 0), 0)),
    remarksCount
  }
}

const closeMonthModal = () => {
  selectedMonthKey.value = null
  selectedMonthDetail.value = null
}

const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && selectedMonthDetail.value) {
    closeMonthModal()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
})

const onTileLeave = () => {
  tooltip.value.visible = false
}
</script>

<style scoped>
.yearly-pnl-overview {
  width: 100%;
}

.overview-loading,
.overview-error,
.overview-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 2rem;
  background: var(--bg-ffffff);
  border: 1px solid var(--bd-e2e8f0);
  border-radius: 6px;
  color: var(--color-text-muted);
  font-size: 0.925rem;
}

.overview-error {
  color: var(--color-loss-text);
}

.retry-btn {
  padding: 0.35rem 0.75rem;
  min-height: auto;
  font-size: 0.825rem;
  border-radius: var(--radius-control);
  background: var(--bg-f1f5f9);
  color: var(--fg-334155);
  border: 1px solid var(--bd-cbd5e1);
}

.spinner {
  width: 18px;
  height: 18px;
  border: 2px solid var(--bd-e2e8f0);
  border-top-color: #10b981;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.25rem;
}

@media (min-width: 1024px) {
  .overview-grid {
    grid-template-columns: 1.15fr 1fr;
  }
}

.overview-card {
  min-width: 0;
  background: var(--bg-ffffff);
  border: 1px solid var(--bd-e2e8f0);
  border-radius: var(--radius-card);
  padding: 1.25rem 1.35rem;
  display: flex;
  flex-direction: column;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.card-title-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.title-icon {
  font-size: 0.95rem;
  line-height: 1;
}

.legend-square {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  background-color: #10b981;
  display: inline-block;
}

.card-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--fg-1e293b);
}

.card-subtitle {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

/* Left Panel: Year Rows */
.year-rows {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.year-row {
  display: grid;
  grid-template-columns: 44px 1fr 1fr;
  align-items: center;
  gap: 1rem;
  padding-bottom: 0.65rem;
  border-bottom: 1px solid var(--bd-f1f5f9);
}

.year-row:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

@media (max-width: 640px) {
  .year-row {
    grid-template-columns: 40px minmax(0, 1fr);
    gap: 0.5rem 0.75rem;
  }
  .year-row .metric-block:last-child {
    grid-column: 2;
  }
}

.year-label {
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.metric-block {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
}

.metric-labels {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.76rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex-wrap: wrap;
}

.label-hit {
  color: var(--fg-334155);
}

.label-miss {
  color: var(--fg-475569);
}

.label-profit {
  color: var(--fg-16a34a);
}

.label-loss {
  color: var(--color-loss-text);
}

.dual-bar {
  display: flex;
  align-items: center;
  gap: 2px;
  width: 100%;
  height: 5px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--bg-f1f5f9);
}

.bar-segment {
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
}

.bar-hit {
  background-color: #0ea5e9;
}

.bar-miss {
  background-color: #f59e0b;
}

.bar-profit {
  background-color: #10b981;
}

.bar-loss {
  background-color: #ef4444;
}

.bar-empty {
  background-color: var(--bg-e2e8f0);
}

/* Right Panel: Profit Loss Tile Heatmap */
.heatmap-scroll {
  overflow-x: auto;
  padding-bottom: 0.25rem;
}

.tile-matrix {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 360px;
}

.tile-row,
.tile-footer-row {
  display: grid;
  grid-template-columns: 40px 1fr;
  align-items: center;
  gap: 0.65rem;
}

.tile-year-label {
  font-size: 0.76rem;
  font-weight: 500;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.tile-cells,
.tile-month-labels {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 5px;
}

.pnl-tile {
  height: 24px;
  border-radius: 4px;
  border: 1px solid var(--bd-0f172a-a5);
  transition: transform 0.12s ease, box-shadow 0.12s ease;
  cursor: default;
}

.pnl-tile.has-trades {
  cursor: pointer;
}

.pnl-tile.is-selected {
  outline: 2px solid #1e293b;
  outline-offset: 1px;
}

.pnl-tile:hover {
  box-shadow: 0 0 0 1px var(--color-border);
  z-index: 2;
}

.tile-footer-row {
  margin-top: 2px;
}

.tile-month-label {
  text-align: center;
  font-size: 0.7rem;
  font-weight: 500;
  color: var(--color-text-muted);
}

/* Floating Tooltip */
.tile-tooltip {
  position: fixed;
  transform: translate(-50%, -100%);
  background: var(--bg-ffffff);
  border: 1px solid var(--bd-cbd5e1);
  border-radius: 6px;
  padding: 0.5rem 0.75rem;
  pointer-events: none;
  z-index: 1000;
  white-space: nowrap;
}

.tooltip-title {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--fg-334155);
  margin-bottom: 0.15rem;
}

.tooltip-pnl {
  font-size: 0.85rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.tooltip-pnl.positive {
  color: var(--fg-16a34a);
}

.tooltip-pnl.negative {
  color: var(--color-loss-text);
}

.tooltip-meta,
.tooltip-empty {
  font-size: 0.72rem;
  color: var(--color-text-muted);
}

/* Detailed Monthly Breakdown Modal */
.month-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 1100;
}

.month-modal-card {
  width: 100%;
  max-width: 400px;
  background: var(--bg-ffffff);
  border: 1px solid var(--bd-e2e8f0);
  border-radius: var(--radius-card);
  padding: 1.35rem;
}

.month-modal-card.profitable {
  border-left: 4px solid #10b981;
}

.month-modal-card.loss {
  border-left: 4px solid #ef4444;
}

.month-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.85rem;
  margin-bottom: 0.9rem;
  border-bottom: 1px solid var(--bd-e2e8f0);
}

.month-modal-title {
  margin: 0 0 0.25rem 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--fg-1e293b);
}

.month-trade-count {
  display: inline-block;
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--color-text-muted);
  background: var(--bg-f1f5f9);
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
}

.month-modal-close {
  background: var(--bg-f1f5f9);
  color: var(--fg-475569);
  border: 1px solid var(--bd-e2e8f0);
  border-radius: var(--radius-card);
  width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.9rem;
  cursor: pointer;
}

.month-modal-close:hover {
  background: var(--bg-e2e8f0);
  color: var(--fg-1e293b);
}

.monthly-stats {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.monthly-stat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.9rem;
}

.stat-label {
  color: var(--color-text-muted);
  font-weight: 500;
}

.stat-value {
  font-weight: 600;
  color: var(--fg-1e293b);
  font-variant-numeric: tabular-nums;
}

.stat-value.positive {
  color: var(--fg-16a34a);
}

.stat-value.negative {
  color: var(--color-loss-text);
}

.stat-value.neutral {
  color: #d97706;
}

.remarks-section {
  margin-top: 0.4rem;
  padding-top: 0.6rem;
  border-top: 1px solid var(--bd-f1f5f9);
}

.remarks-header {
  margin-bottom: 0.35rem;
  font-size: 0.85rem;
}

.remarks-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.remark-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.84rem;
  color: var(--fg-334155);
}

.remark-count {
  font-weight: 600;
  background: var(--bg-f1f5f9);
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  font-size: 0.78rem;
}

.win-loss-breakdown {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  margin-top: 0.65rem;
  padding-top: 0.7rem;
  border-top: 1px solid var(--bd-f1f5f9);
}

.wins,
.losses {
  font-size: 0.8rem;
  font-weight: 600;
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
}

.wins {
  background: var(--bg-dcfce7);
  color: var(--fg-166534);
}

.losses {
  background: var(--bg-fee2e2);
  color: var(--fg-991b1b);
}
</style>
