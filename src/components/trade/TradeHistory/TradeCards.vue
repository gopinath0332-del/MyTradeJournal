<template>
  <div class="mobile-trades">
    <LoadingSpinner
      v-if="isLoading"
      :message="loadingMessage || 'Loading trades...'"
      size="large"
      full-height
    />

    <template v-else>
      <div class="mobile-sort-controls">
        <label for="mobileSortSelect">Sort by:</label>
        <select id="mobileSortSelect" :value="sortKey" @change="handleSortChange">
          <option value="entryDate">Date</option>
          <option value="symbol">Symbol</option>
          <option value="type">Type</option>
          <option value="entryPrice">Entry Price</option>
          <option value="exitPrice">{{ activeTab === 'open' ? 'LTP' : 'Exit Price' }}</option>
          <option value="pnlPercentage">Return %</option>
          <option v-if="activeTab === 'open'" value="pnlAmount">PnL Amount</option>
          <option v-if="activeTab !== 'open'" value="fundingCharge">Funding</option>
          <option v-if="activeTab === 'open'" value="capitalUsed">Capital Used</option>
        </select>
        <button class="sort-direction-btn" @click="$emit('toggleSort')">
          {{ sortOrder === 'asc' ? '↑' : '↓' }}
        </button>
      </div>

      <div class="trade-cards">
        <div
          v-for="trade in trades"
          :key="trade.id"
          class="trade-card"
          :class="{ 'profit': trade.pnlAmount > 0, 'loss': trade.pnlAmount < 0 }"
        >
          <div class="trade-card-header">
            <div class="trade-symbol">{{ trade.symbol }}</div>
            <div class="trade-date">{{ formatDate(trade.entryDate) }}</div>
          </div>

          <div class="trade-card-body">
            <div class="trade-row">
              <span class="trade-label">Type:</span>
              <span
                class="trade-value"
                :class="{ 'type-buy': trade.type === 'BUY', 'type-sell': trade.type === 'SELL' }"
              >
                {{ trade.type }}
              </span>
            </div>
            <div class="trade-row">
              <span class="trade-label">Entry:</span>
              <span class="trade-value">{{ formatVal(trade.entryPrice) }}</span>
            </div>
            <div class="trade-row">
              <span class="trade-label">{{ activeTab === 'open' ? 'LTP:' : 'Exit:' }}</span>
              <span class="trade-value">
                {{ formatVal(trade.exitPrice) }}
                <span v-if="trade.isLive" class="live-badge">LIVE</span>
              </span>
            </div>
            <div class="trade-row">
              <span class="trade-label">Return %:</span>
              <span
                class="trade-value"
                :class="{ 'profit': (trade.pnlPercentage || 0) > 0, 'loss': (trade.pnlPercentage || 0) < 0 }"
              >
                {{ (trade.pnlPercentage || 0).toFixed(2) }}%
              </span>
            </div>
            <div v-if="activeTab === 'open'" class="trade-row">
              <span class="trade-label">PnL Amount:</span>
              <span
                class="trade-value"
                :class="{ 'profit': (trade.pnlAmount || 0) > 0, 'loss': (trade.pnlAmount || 0) < 0 }"
              >
                {{ formatVal(trade.pnlAmount) }}
              </span>
            </div>
            <div v-if="activeTab !== 'open'" class="trade-row">
              <span class="trade-label">Funding:</span>
              <span class="trade-value" :class="{ 'profit': (trade.fundingCharge || 0) > 0, 'loss': (trade.fundingCharge || 0) < 0 }">
                {{ formatVal(trade.fundingCharge) }}
              </span>
            </div>
            <div v-if="activeTab === 'open'" class="trade-row">
              <span class="trade-label">Capital Used:</span>
              <span class="trade-value">{{ formatVal(trade.capitalUsed) }}</span>
            </div>
          </div>

          <div class="trade-card-actions">
            <button
              class="action-btn view-btn"
              :class="{ 'has-remarks': trade.remarks }"
              @click="$emit('view', trade)"
            >
              View
            </button>
            <button class="action-btn edit-btn" @click="$emit('edit', trade)">
              Edit
            </button>
            <button class="action-btn delete-btn" @click="$emit('delete', trade)">
              Delete
            </button>
          </div>
        </div>

        <div v-if="!isLoading && trades.length === 0" class="empty-state-mobile">
          <EmptyState
            icon="📊"
            :title="`No ${activeTab} trades found`"
            :message="activeTab === 'open' ? 'No open trades at the moment' : 'Try adjusting your filters or add your first trade to get started'"
            :full-height="true"
          />
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import LoadingSpinner from '../../ui/LoadingSpinner.vue'
import EmptyState from '../../ui/EmptyState.vue'
import { formatDate, formatCurrency } from './tradeHistoryUtils'
import { useProfiles } from '@/composables/useProfiles'

const { currencySymbol } = useProfiles()
const formatVal = (val: number | null | undefined) => formatCurrency(val, currencySymbol.value)

interface Trade {
  id: string
  symbol: string
  type: string
  entryDate: string
  entryPrice: number
  exitPrice: number
  pnlAmount: number
  pnlPercentage?: number
  fundingCharge?: number
  capitalUsed: number
  remarks?: string
  isLive?: boolean
}

defineProps<{
  trades: Trade[]
  sortKey: string
  sortOrder: string
  isLoading: boolean
  loadingMessage?: string
  activeTab: string
}>()

const emit = defineEmits<{
  sort: [key: string]
  toggleSort: []
  view: [trade: Trade]
  edit: [trade: Trade]
  delete: [trade: Trade]
}>()

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const handleSortChange = (event: any) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const target = event.target as any
  emit('sort', target.value)
}
</script>

<style scoped>
.mobile-trades {
  display: block;
}

@media (min-width: 768px) {
  .mobile-trades {
    display: none;
  }
}

.mobile-sort-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 1rem;
  padding: 12px;
  background-color: var(--bg-f8fafc);
  border-radius: 8px;
}

.mobile-sort-controls label {
  font-weight: 500;
  color: var(--fg-374151);
}

.mobile-sort-controls select {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid var(--bd-d1d5db);
  border-radius: 6px;
  background-color: var(--bg-ffffff);
  font-size: 14px;
}

.sort-direction-btn {
  padding: 8px 12px;
  background-color: #3b82f6;
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
  min-width: 40px;
}

.sort-direction-btn:hover {
  background-color: #2563eb;
}

.trade-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.trade-card {
  background-color: var(--bg-ffffff);
  border: 1px solid var(--bd-e5e7eb);
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  transition: all 0.2s ease;
}

.trade-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-1px);
}

.trade-card.profit {
  border-left: 4px solid #22c55e;
  background-color: rgba(34, 197, 94, 0.02);
}

.trade-card.loss {
  border-left: 4px solid #ef4444;
  background-color: rgba(239, 68, 68, 0.02);
}

.trade-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--bd-f3f4f6);
}

.trade-symbol {
  font-size: 18px;
  font-weight: 700;
  color: var(--fg-111827);
}

.trade-date {
  font-size: 14px;
  color: var(--fg-6b7280);
  font-weight: 500;
}

.trade-card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.trade-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.trade-label {
  font-size: 14px;
  color: var(--fg-6b7280);
  font-weight: 500;
}

.trade-value {
  font-size: 14px;
  color: var(--fg-111827);
  font-weight: 600;
}

.trade-value.type-buy {
  color: #22c55e;
}

.trade-value.type-sell {
  color: #ef4444;
}

.pnl-value.profit {
  color: #22c55e;
}

.pnl-value.loss {
  color: #ef4444;
}

.trade-card-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.trade-card-actions .action-btn {
  flex: 1;
  min-width: 70px;
  padding: 10px 12px;
  font-size: 14px;
  font-weight: 500;
  border-radius: 4px;
  cursor: pointer;
  touch-action: manipulation;
}

.view-btn {
  background-color: var(--bg-e5e7eb);
  color: var(--fg-374151);
  border: none;
}

.view-btn:hover {
  background-color: var(--bg-d1d5db);
}

.view-btn.has-remarks {
  background-color: #3b82f6;
  color: #fff;
}

.view-btn.has-remarks:hover {
  background-color: #2563eb;
}

.edit-btn {
  background-color: #4CAF50;
  color: white;
  border: none;
}

.edit-btn:hover {
  background-color: #45a049;
}

.delete-btn {
  background-color: #ef4444;
  color: white;
  border: none;
}

.delete-btn:hover {
  background-color: #dc2626;
}

.empty-state-mobile {
  width: 100%;
}

.live-badge {
  display: inline-block;
  padding: 1px 3px;
  background-color: #dc2626;
  color: white;
  font-size: 0.55rem;
  font-weight: 800;
  border-radius: 3px;
  margin-left: 4px;
  vertical-align: middle;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% { opacity: 1; }
  50% { opacity: 0.6; }
  100% { opacity: 1; }
}
</style>
