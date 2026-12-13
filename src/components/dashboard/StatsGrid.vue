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

    <!-- Stats cards when data is available -->
    <template v-else-if="!isLoading && !error && stats.tradingDays > 0">
      <div class="stat-card net-pnl" :class="{ 'net-pnl-positive': stats.netPnL > 0, 'net-pnl-negative': stats.netPnL < 0, 'net-pnl-neutral': stats.netPnL === 0 }">
        <div class="stat-title">Net P&L</div>
        <div class="stat-value" :class="{ 'dashboard-text-positive': stats.netPnL > 0, 'dashboard-text-negative': stats.netPnL < 0 }">{{ formatCurrency(stats.netPnL, currencySymbol) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-title">Total Trading Days</div>
        <div class="stat-value">{{ stats.tradingDays }}</div>
      </div>
      <div class="stat-card profit">
        <div class="stat-title">Winning Days</div>
        <div class="stat-value">{{ stats.winDays }}</div>
      </div>
      <div class="stat-card loss">
        <div class="stat-title">Loss Days</div>
        <div class="stat-value">{{ stats.lossDays }}</div>
      </div>
      <div class="stat-card streak-win">
        <div class="stat-title">Max Win Streak</div>
        <div class="stat-value">{{ stats.maxWinStreak }} days</div>
      </div>
      <div class="stat-card streak-loss">
        <div class="stat-title">Max Loss Streak</div>
        <div class="stat-value">{{ stats.maxLossStreak }} days</div>
      </div>
      <div class="stat-card win-rate">
        <div class="stat-title">Win Rate</div>
        <div class="stat-value">{{ stats.winRate }}%</div>
      </div>
      <div class="stat-card max-profit">
        <div class="stat-title">Max Profit in a Day</div>
        <div class="stat-value">{{ formatCurrency(stats.maxProfitDay, currencySymbol) }}</div>
      </div>
      <div class="stat-card max-loss">
        <div class="stat-title">Max Loss in a Day</div>
        <div class="stat-value">{{ formatCurrency(stats.maxLossDay, currencySymbol) }}</div>
      </div>
      <div class="stat-card avg-profit">
        <div class="stat-title">Avg Profit per Day</div>
        <div class="stat-value">{{ formatCurrency(stats.avgProfitDay, currencySymbol) }}</div>
      </div>
      <div class="stat-card avg-loss">
        <div class="stat-title">Avg Loss per Day</div>
        <div class="stat-value">{{ formatCurrency(stats.avgLossDay, currencySymbol) }}</div>
      </div>
      <div class="stat-card total-profit">
        <div class="stat-title">Total Profit</div>
        <div class="stat-value">{{ formatCurrency(stats.totalProfit, currencySymbol) }}</div>
      </div>
      <div class="stat-card total-loss">
        <div class="stat-title">Total Loss</div>
        <div class="stat-value">{{ formatCurrency(stats.totalLoss, currencySymbol) }}</div>
      </div>
      <div class="stat-card avg-daily-pnl">
        <div class="stat-title">Avg Daily P&L</div>
        <div class="stat-value" :class="{ 'dashboard-text-positive': stats.avgDailyPnL > 0, 'dashboard-text-negative': stats.avgDailyPnL < 0 }">{{ formatCurrency(stats.avgDailyPnL, currencySymbol) }}</div>
      </div>
      <div class="stat-card total-funding">
        <div class="stat-title">Total Funding</div>
        <div class="stat-value" :class="{ 'dashboard-text-positive': stats.totalFunding > 0, 'dashboard-text-negative': stats.totalFunding < 0 }">{{ formatCurrency(stats.totalFunding, currencySymbol) }}</div>
      </div>
      <div class="stat-card total-interest">
        <div class="stat-title">Total Interest Paid</div>
        <div class="stat-value dashboard-text-negative">{{ formatCurrency(stats.totalInterestPaid, currencySymbol) }}</div>
      </div>
      <div class="stat-card total-fees">
        <div class="stat-title">Total Trading Fees</div>
        <div class="stat-value dashboard-text-negative">{{ formatCurrency(stats.totalTradingFees, currencySymbol) }}</div>
      </div>
    </template>
  </div>
</template>

<script setup>
import '../../styles/dashboard.css'
import LoadingSpinner from '../ui/LoadingSpinner.vue'
import EmptyState from '../ui/EmptyState.vue'
import { useProfiles } from '@/composables/useProfiles'
import { formatCurrency } from '@/components/trade/TradeHistory/tradeHistoryUtils'

const { currencySymbol } = useProfiles()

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
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  margin-top: 16px;
  max-width: 1400px;
  margin-left: auto;
  margin-right: auto;
  padding: 0 1rem;
}

@media (min-width: 480px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
  }
}

@media (min-width: 768px) {
  .stats-grid {
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
    margin-top: 20px;
    padding: 0;
  }
}

@media (min-width: 1024px) {
  .stats-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

.stat-card {
  background-color: var(--bg-ffffff);
  border: 1px solid var(--border-color);
  border-radius: var(--dashboard-radius-md);
  padding: 16px;
  text-align: center;
  transition: transform var(--dashboard-transition-normal);
  min-height: 80px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

@media (min-width: 768px) {
  .stat-card {
    padding: 20px;
    min-height: 100px;
  }
}

.stat-card:hover {
}

.stat-title {
  color: var(--text-muted);
  font-size: 0.8em;
  margin-bottom: 6px;
  line-height: 1.2;
}

@media (min-width: 768px) {
  .stat-title {
    font-size: 0.9em;
    margin-bottom: 8px;
  }
}

.stat-value {
  font-size: 1.4em;
  font-weight: 600;
  color: var(--text-color);
  line-height: 1.1;
}

/* scoped .stat-value outranks the global dashboard-text-* classes */
.stat-value.dashboard-text-positive {
  color: var(--color-profit-text);
}

.stat-value.dashboard-text-negative {
  color: var(--color-loss-text);
}

@media (min-width: 768px) {
  .stat-value {
    font-size: 1.8em;
  }
}

/* Card type variants */
.stat-card.profit {
}

.stat-card.loss {
}

.stat-card.streak-win {
}

.stat-card.streak-loss {
}

.stat-card.win-rate {
}

.stat-card.max-profit {
}

.stat-card.max-loss {
}

.stat-card.avg-profit {
}

.stat-card.avg-loss {
}

.stat-card.total-profit {
}

.stat-card.total-loss {
}

.stat-card.net-pnl {
}

.stat-card.net-pnl.net-pnl-positive {
}

.stat-card.net-pnl.net-pnl-negative {
}

.stat-card.net-pnl.net-pnl-neutral {
}

.stat-card.avg-daily-pnl {
}

.stat-card.total-funding {
}

.stat-card.total-interest {
}

.stat-card.total-fees {
}

/* Empty state styles */
.empty-state-container {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}
</style>
