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
          <option v-if="activeTab === 'open'" value="lots">Qty</option>
          <option v-if="activeTab !== 'open'" value="exitPrice">Exit Price</option>
          <option v-if="activeTab !== 'open'" value="pnlPercentage">Return %</option>
          <option v-if="activeTab === 'open'" value="capitalUsed">Capital Used</option>
          <option v-if="activeTab === 'open'" value="weight">Weight %</option>
          <option value="daysHeld">Days</option>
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
        >
          <div class="trade-card-header">
            <div class="trade-symbol">
              {{ trade.symbol }}
              <span v-if="trade.fundingType === 'MTF'" class="chip-mtf">MTF</span>
            </div>
            <div v-if="activeTab !== 'open'" class="num card-pnl" :class="pnlClass(trade.pnlAmount)">
              <span aria-hidden="true">{{ pnlArrow(trade.pnlAmount) }}</span> {{ formatSignedINR(trade.pnlAmount) }}
            </div>
            <div v-else class="trade-date num">{{ formatDate(trade.entryDate) }}</div>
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
            <div v-if="activeTab === 'open'" class="trade-row">
              <span class="trade-label">Qty:</span>
              <span class="trade-value">{{ trade.lots }}</span>
            </div>
            <div v-if="activeTab !== 'open'" class="trade-row">
              <span class="trade-label">Exit:</span>
              <span class="trade-value">{{ formatVal(trade.exitPrice) }}</span>
            </div>
            <div v-if="activeTab !== 'open'" class="trade-row">
              <span class="trade-label">Return %:</span>
              <span
                class="trade-value"
                :class="pnlClass(trade.pnlPercentage)"
              >
                {{ (trade.pnlPercentage || 0) > 0 ? '+' : '' }}{{ (trade.pnlPercentage || 0).toFixed(2) }}%
              </span>
            </div>
            <div v-if="activeTab === 'open'" class="trade-row">
              <span class="trade-label">Capital Used:</span>
              <span class="trade-value">{{ formatVal(trade.capitalUsed) }}</span>
            </div>
            <div v-if="activeTab === 'open'" class="trade-row">
              <span class="trade-label">Weight %:</span>
              <span class="trade-value">{{ weightPct(trade.capitalUsed, totalCapital) }}</span>
            </div>
            <div class="trade-row">
              <span class="trade-label">Days:</span>
              <span class="trade-value">{{ daysSince(trade.entryDate, trade.exitDate) }}</span>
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
            icon=""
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
import { computed } from 'vue'
import { formatDate, formatCurrency, daysSince, weightPct } from './tradeHistoryUtils'
import { formatSignedINR, pnlClass, pnlArrow } from '@/utils/money'
import { useProfiles } from '@/composables/useProfiles'

const { currencySymbol } = useProfiles()
const formatVal = (val: number | null | undefined) => formatCurrency(val, currencySymbol.value)

interface Trade {
  id: string
  symbol: string
  type: string
  entryDate: string
  exitDate?: string | null
  entryPrice: number
  lots?: number
  exitPrice: number
  pnlAmount: number
  pnlPercentage?: number
  capitalUsed: number
  remarks?: string
  fundingType?: string
}

const props = defineProps<{
  trades: Trade[]
  sortKey: string
  sortOrder: string
  isLoading: boolean
  loadingMessage?: string
  activeTab: string
}>()

const totalCapital = computed(() => props.trades.reduce((sum, t) => sum + (t.capitalUsed || 0), 0))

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
  border-radius: var(--radius-control);
}

.mobile-sort-controls label {
  font-weight: 500;
  color: var(--fg-374151);
}

.mobile-sort-controls select {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid var(--bd-d1d5db);
  border-radius: var(--radius-control);
  background-color: var(--bg-ffffff);
  font-size: 14px;
}

.sort-direction-btn {
  padding: 8px 12px;
  background-color: var(--color-accent);
  color: white;
  border: none;
  border-radius: var(--radius-control);
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
  min-width: 40px;
}

.sort-direction-btn:hover {
  background-color: var(--color-accent);
}

.trade-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.trade-card {
  background-color: var(--bg-ffffff);
  border: 1px solid var(--bd-e5e7eb);
  border-radius: var(--radius-card);
  padding: 16px;
  transition: all 0.2s ease;
}

.trade-card:hover {
  box-shadow: 0 0 0 1px var(--color-border);
}

.trade-symbol {
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-pnl {
  font-weight: 600;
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
  color: var(--color-profit-text);
}

.trade-value.type-sell {
  color: var(--color-loss-text);
}

.pnl-value.profit {
  color: var(--color-profit-text);
}

.pnl-value.loss {
  color: var(--color-loss-text);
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
  border-radius: var(--radius-control);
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
  background-color: var(--color-accent);
  color: #fff;
}

.view-btn.has-remarks:hover {
  background-color: var(--color-accent);
}

.edit-btn {
  background-color: #10b981;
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


</style>
