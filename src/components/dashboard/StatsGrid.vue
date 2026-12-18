<template>
  <div class="stats-grid" style="position: relative;">
    <!-- Loading state -->
    <LoadingSpinner
      v-if="isLoading"
      message="Loading statistics..."
      size="large"
      full-height
    />

    <!-- Error state -->
    <div v-else-if="error" class="dashboard-loader-overlay">
      <div class="dashboard-error-card">
        <div class="dashboard-error-message">{{ error }}</div>
        <button v-if="onRetry" class="dashboard-retry-button" @click="onRetry">
          Try Again
        </button>
      </div>
    </div>

    <!-- Empty state -->
    <div v-else-if="!isLoading && stats.tradingDays === 0" class="empty-state-container">
      <EmptyState
        icon=""
        title="No trading data yet"
        message="Start logging trades to see your statistics here"
        :full-height="false"
      />
    </div>

    <!-- Stats when data is available -->
    <template v-else-if="!isLoading && !error && stats.tradingDays > 0">
      <div class="kpi-row">
        <div class="kpi-card">
          <span class="kpi-label">Net P&amp;L</span>
          <span class="kpi-value num" :class="pnlClass(stats.netPnL)">
            <span aria-hidden="true">{{ pnlArrow(stats.netPnL) }}</span> {{ signed(stats.netPnL) }}
          </span>
          <span class="kpi-note">{{ stats.tradingDays }} trading days</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Win rate</span>
          <span class="kpi-value num">{{ stats.winRate }}%</span>
          <div class="win-bar" role="img" :aria-label="`${stats.winDays} green days, ${stats.lossDays} red days`">
            <i :style="{ width: `${Math.min(100, Math.max(0, Number(stats.winRate) || 0))}%` }" />
          </div>
          <span class="kpi-note">{{ stats.winDays }} green · {{ stats.lossDays }} red days</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Average day</span>
          <span class="kpi-value num" :class="pnlClass(stats.avgDailyPnL)">{{ signed(stats.avgDailyPnL) }}</span>
          <span class="kpi-note">
            Avg green <span class="num pnl-pos">{{ signed(stats.avgProfitDay) }}</span> · red <span class="num pnl-neg">{{ signed(-Math.abs(stats.avgLossDay)) }}</span>
          </span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Best / worst day</span>
          <span class="kpi-value kpi-value--pair num">
            <span class="pnl-pos">{{ signed(stats.maxProfitDay) }}</span>
            <span class="pnl-neg">{{ signed(-Math.abs(stats.maxLossDay)) }}</span>
          </span>
          <span class="kpi-note">Streaks: {{ stats.maxWinStreak }} green · {{ stats.maxLossStreak }} red days</span>
        </div>
      </div>

      <section class="more-card" aria-labelledby="more-figures">
        <h3 id="more-figures">More figures</h3>
        <dl class="more-grid">
          <div><dt>Total profit</dt><dd class="num pnl-pos">{{ signed(stats.totalProfit) }}</dd></div>
          <div><dt>Total loss</dt><dd class="num pnl-neg">{{ signed(-Math.abs(stats.totalLoss)) }}</dd></div>
          <div><dt>Funding received</dt><dd class="num" :class="pnlClass(stats.totalFunding)">{{ signed(stats.totalFunding) }}</dd></div>
          <div><dt>MTF interest paid</dt><dd class="num" :class="pnlClass(-Math.abs(stats.totalInterestPaid))">{{ signed(-Math.abs(stats.totalInterestPaid)) }}</dd></div>
          <div><dt>Trading charges</dt><dd class="num" :class="pnlClass(-Math.abs(stats.totalTradingFees))">{{ signed(-Math.abs(stats.totalTradingFees)) }}</dd></div>
          <div><dt>Longest green streak</dt><dd class="num">{{ stats.maxWinStreak }} days</dd></div>
          <div><dt>Longest red streak</dt><dd class="num">{{ stats.maxLossStreak }} days</dd></div>
        </dl>
      </section>
    </template>
  </div>
</template>

<script setup>
import '../../styles/dashboard.css'
import LoadingSpinner from '../ui/LoadingSpinner.vue'
import EmptyState from '../ui/EmptyState.vue'
import { formatSignedINR, pnlClass, pnlArrow } from '@/utils/money'

const signed = (v) => formatSignedINR(v)

const _props = defineProps({
  stats: {
    type: Object,
    required: false,
    default: () => ({
      tradingDays: 0,
      winDays: 0,
      lossDays: 0,
      maxWinStreak: 0,
      maxLossStreak: 0,
      winRate: 0,
      maxProfitDay: 0,
      maxLossDay: 0,
      avgProfitDay: 0,
      avgLossDay: 0,
      totalProfit: 0,
      totalLoss: 0,
      netPnL: 0,
      avgDailyPnL: 0,
      totalFunding: 0,
      totalInterestPaid: 0,
      totalTradingFees: 0
    })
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
    default: null
  }
})
</script>

<style scoped>
.stats-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
}

.kpi-card,
.more-card {
  box-sizing: border-box;
  padding: 18px 20px;
  border-radius: var(--radius-card);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  min-width: 0;
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.kpi-label {
  font-size: 13px;
  color: var(--color-text-muted);
}

.kpi-value {
  font-size: 26px;
  font-weight: 600;
  line-height: 1.15;
  color: var(--color-text);
  overflow-wrap: anywhere;
}

.kpi-value.pnl-pos { color: var(--color-profit-text); }
.kpi-value.pnl-neg { color: var(--color-loss-text); }

.kpi-value--pair {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  font-size: 20px;
}

.kpi-note {
  font-size: 12px;
  color: var(--color-text-muted);
}

.win-bar {
  height: 6px;
  border-radius: 3px;
  background: color-mix(in srgb, var(--color-loss) 45%, var(--color-surface));
  overflow: hidden;
}

.win-bar i {
  display: block;
  height: 100%;
  background: var(--color-profit);
}

.more-card h3 {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
}

.more-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 14px 20px;
}

.more-grid dt {
  font-size: 12px;
  color: var(--color-text-muted);
}

.more-grid dd {
  margin: 4px 0 0;
  font-size: 15px;
  font-weight: 600;
}

.empty-state-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}
</style>
