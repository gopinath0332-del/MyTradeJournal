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
        <div class="dashboard-error-icon">⚠️</div>
        <div class="dashboard-error-message">{{ error }}</div>
        <button v-if="onRetry" class="dashboard-retry-button" @click="onRetry">
          Try Again
        </button>
      </div>
    </div>

    <!-- Empty state -->
    <div v-else-if="!isLoading && stats.tradingDays === 0" class="empty-state-container">
      <EmptyState
        icon="📊"
        title="No trading data yet"
        message="Start logging trades to see your statistics here"
        :full-height="false"
      />
    </div>

    <!-- Stats cards when data is available -->
    <template v-else-if="!isLoading && !error && stats.tradingDays > 0">
      <div class="stat-card net-pnl" :class="{ 'net-pnl-positive': stats.netPnL > 0, 'net-pnl-negative': stats.netPnL < 0, 'net-pnl-neutral': stats.netPnL === 0 }">
        <div class="stat-title">Net P&L</div>
        <div class="stat-value" :class="{ 'dashboard-text-positive': stats.netPnL > 0, 'dashboard-text-negative': stats.netPnL < 0 }">{{ currencySymbol }}{{ stats.netPnL }}</div>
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
        <div class="stat-value">{{ currencySymbol }}{{ stats.maxProfitDay }}</div>
      </div>
      <div class="stat-card max-loss">
        <div class="stat-title">Max Loss in a Day</div>
        <div class="stat-value">{{ currencySymbol }}{{ stats.maxLossDay }}</div>
      </div>
      <div class="stat-card avg-profit">
        <div class="stat-title">Avg Profit per Day</div>
        <div class="stat-value">{{ currencySymbol }}{{ stats.avgProfitDay }}</div>
      </div>
      <div class="stat-card avg-loss">
        <div class="stat-title">Avg Loss per Day</div>
        <div class="stat-value">{{ currencySymbol }}{{ stats.avgLossDay }}</div>
      </div>
      <div class="stat-card total-profit">
        <div class="stat-title">Total Profit</div>
        <div class="stat-value">{{ currencySymbol }}{{ stats.totalProfit }}</div>
      </div>
      <div class="stat-card total-loss">
        <div class="stat-title">Total Loss</div>
        <div class="stat-value">{{ currencySymbol }}{{ stats.totalLoss }}</div>
      </div>
      <div class="stat-card avg-daily-pnl">
        <div class="stat-title">Avg Daily P&L</div>
        <div class="stat-value" :class="{ 'dashboard-text-positive': stats.avgDailyPnL > 0, 'dashboard-text-negative': stats.avgDailyPnL < 0 }">{{ currencySymbol }}{{ stats.avgDailyPnL }}</div>
      </div>
      <div class="stat-card total-funding">
        <div class="stat-title">Total Funding</div>
        <div class="stat-value" :class="{ 'dashboard-text-positive': stats.totalFunding > 0, 'dashboard-text-negative': stats.totalFunding < 0 }">{{ currencySymbol }}{{ stats.totalFunding }}</div>
      </div>
      <div class="stat-card total-interest">
        <div class="stat-title">Total Interest Paid</div>
        <div class="stat-value dashboard-text-negative">{{ currencySymbol }}{{ stats.totalInterestPaid }}</div>
      </div>
      <div class="stat-card total-fees">
        <div class="stat-title">Total Trading Fees</div>
        <div class="stat-value dashboard-text-negative">{{ currencySymbol }}{{ stats.totalTradingFees }}</div>
      </div>
    </template>
  </div>
</template>

<script setup>
import '../../styles/dashboard.css'
import LoadingSpinner from '../ui/LoadingSpinner.vue'
import EmptyState from '../ui/EmptyState.vue'
import { useProfiles } from '@/composables/useProfiles'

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
  box-shadow: var(--shadow);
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
  transform: translateY(-2px);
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

@media (min-width: 768px) {
  .stat-value {
    font-size: 1.8em;
  }
}

/* Card type variants */
.stat-card.profit {
  border-left: 4px solid var(--primary-color);
}

.stat-card.loss {
  border-left: 4px solid var(--danger-color);
}

.stat-card.streak-win {
  border-left: 4px solid #4CAF50;
}

.stat-card.streak-loss {
  border-left: 4px solid #FF9800;
}

.stat-card.win-rate {
  border-left: 4px solid #2196F3;
}

.stat-card.max-profit {
  border-left: 4px solid var(--dashboard-success);
}

.stat-card.max-loss {
  border-left: 4px solid #D32F2F;
}

.stat-card.avg-profit {
  border-left: 4px solid #4CAF50;
}

.stat-card.avg-loss {
  border-left: 4px solid #F44336;
}

.stat-card.total-profit {
  border-left: 4px solid var(--dashboard-success);
}

.stat-card.total-loss {
  border-left: 4px solid var(--dashboard-danger);
}

.stat-card.net-pnl {
  border-left: 4px solid #1976D2;
}

.stat-card.net-pnl.net-pnl-positive {
  border-left: 4px solid var(--dashboard-success);
}

.stat-card.net-pnl.net-pnl-negative {
  border-left: 4px solid var(--dashboard-danger);
}

.stat-card.net-pnl.net-pnl-neutral {
  border-left: 4px solid #1976D2;
}

.stat-card.avg-daily-pnl {
  border-left: 4px solid #0D47A1;
}

.stat-card.total-funding {
  border-left: 4px solid #9C27B0;
}

.stat-card.total-interest {
  border-left: 4px solid #E91E63;
}

.stat-card.total-fees {
  border-left: 4px solid #607D8B;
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
