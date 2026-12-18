<template>
  <div class="table-container desktop-table">
    <LoadingSpinner
      v-if="isLoading"
      :message="loadingMessage || 'Loading trades...'"
      size="large"
      full-height
    />

    <table v-else-if="!isLoading">
      <thead>
        <tr>
          <th :class="{ active: sortKey === 'entryDate' }" @click="$emit('sort', 'entryDate')">
            Date
            <span class="sort-arrow">{{ getSortArrow('entryDate') }}</span>
          </th>
          <th :class="{ active: sortKey === 'symbol' }" @click="$emit('sort', 'symbol')">
            Symbol
            <span class="sort-arrow">{{ getSortArrow('symbol') }}</span>
          </th>
          <th :class="{ active: sortKey === 'type' }" @click="$emit('sort', 'type')">
            Type
            <span class="sort-arrow">{{ getSortArrow('type') }}</span>
          </th>
          <th class="r" :class="{ active: sortKey === 'entryPrice' }" @click="$emit('sort', 'entryPrice')">
            Entry
            <span class="sort-arrow">{{ getSortArrow('entryPrice') }}</span>
          </th>
          <th
            v-if="activeTab === 'open'"
            class="r"
            :class="{ active: sortKey === 'lots' }"
            @click="$emit('sort', 'lots')"
          >
            Qty
            <span class="sort-arrow">{{ getSortArrow('lots') }}</span>
          </th>
          <th
            v-if="activeTab !== 'open'"
            class="r"
            :class="{ active: sortKey === 'exitPrice' }"
            @click="$emit('sort', 'exitPrice')"
          >
            Exit
            <span class="sort-arrow">{{ getSortArrow('exitPrice') }}</span>
          </th>
          <th
            v-if="activeTab !== 'open'"
            class="r"
            :class="{ active: sortKey === 'pnlAmount' }"
            @click="$emit('sort', 'pnlAmount')"
          >
            P&amp;L
            <span class="sort-arrow">{{ getSortArrow('pnlAmount') }}</span>
          </th>
          <th
            v-if="activeTab !== 'open'"
            class="r"
            :class="{ active: sortKey === 'pnlPercentage' }"
            @click="$emit('sort', 'pnlPercentage')"
          >
            Return
            <span class="sort-arrow">{{ getSortArrow('pnlPercentage') }}</span>
          </th>
          <th
            v-if="activeTab === 'open'"
            class="r"
            :class="{ active: sortKey === 'capitalUsed' }"
            @click="$emit('sort', 'capitalUsed')"
          >
            Capital used
            <span class="sort-arrow">{{ getSortArrow('capitalUsed') }}</span>
          </th>
          <th
            v-if="activeTab === 'open'"
            class="r"
            :class="{ active: sortKey === 'weight' }"
            @click="$emit('sort', 'weight')"
          >
            Weight
            <span class="sort-arrow">{{ getSortArrow('weight') }}</span>
          </th>
          <th class="r" :class="{ active: sortKey === 'daysHeld' }" @click="$emit('sort', 'daysHeld')">
            Days
            <span class="sort-arrow">{{ getSortArrow('daysHeld') }}</span>
          </th>
          <th><span class="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="trade in trades"
          :key="trade.id"
          class="trade-row"
          @click="$emit('view', trade)"
        >
          <td class="num muted">{{ formatDate(trade.entryDate) }}</td>
          <td>
            <span class="symbol-cell">
              <span class="symbol">{{ trade.symbol }}</span>
              <span v-if="trade.fundingType === 'MTF'" class="chip-mtf">MTF</span>
              <span v-if="trade.failureModes && trade.failureModes.length > 0" class="failure-indicator" title="Has failure analysis">●<span class="sr-only">Has failure analysis</span></span>
            </span>
          </td>
          <td class="side" :class="{ 'type-sell': trade.type === 'SELL' }">
            {{ trade.type }}
          </td>
          <td class="num r">{{ formatVal(trade.entryPrice) }}</td>
          <td v-if="activeTab === 'open'" class="num r">{{ trade.lots }}</td>
          <td v-if="activeTab !== 'open'" class="num r">
            {{ formatVal(trade.exitPrice) }}
          </td>
          <td v-if="activeTab !== 'open'" class="num r pnl" :class="pnlClass(trade.pnlAmount)">
            <span aria-hidden="true">{{ pnlArrow(trade.pnlAmount) }}</span> {{ formatSignedINR(trade.pnlAmount) }}
          </td>
          <td v-if="activeTab !== 'open'" class="num r" :class="pnlClass(trade.pnlPercentage)">
            {{ (trade.pnlPercentage || 0) > 0 ? '+' : '' }}{{ (trade.pnlPercentage || 0).toFixed(2) }}%
          </td>
          <td v-if="activeTab === 'open'" class="num r">
            {{ formatVal(trade.capitalUsed) }}
          </td>
          <td v-if="activeTab === 'open'" class="num r">{{ weightPct(trade.capitalUsed, totalCapital) }}</td>
          <td class="num r">{{ daysSince(trade.entryDate, trade.exitDate) }}</td>
          <td class="actions-cell">
            <div class="actions-container">
              <button
                class="action-btn view-btn"
                :class="{ 'has-remarks': trade.remarks }"
                @click.stop="$emit('view', trade)"
              >
                View
              </button>
              <button class="action-btn edit-btn" @click.stop="$emit('edit', trade)">
                Edit
              </button>
              <button class="action-btn delete-btn" @click.stop="$emit('delete', trade)">
                Delete
              </button>
            </div>
          </td>
        </tr>
        <tr v-if="!isLoading && trades.length === 0">
          <td :colspan="activeTab === 'open' ? 9 : 9" class="empty-state-cell">
            <EmptyState
              icon=""
              :title="`No ${activeTab} trades found`"
              :message="activeTab === 'open' ? 'No open trades at the moment' : 'Try adjusting your filters or add some trades to get started'"
              :full-height="false"
            />
          </td>
        </tr>
      </tbody>
    </table>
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
  failureModes?: string[]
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

defineEmits<{
  sort: [key: string]
  view: [trade: Trade]
  edit: [trade: Trade]
  delete: [trade: Trade]
}>()

const totalCapital = computed(() => props.trades.reduce((sum, t) => sum + (t.capitalUsed || 0), 0))

const getSortArrow = (key: string) => {
  if (props.sortKey !== key) return ''
  return props.sortOrder === 'asc' ? '↑' : '↓'
}
</script>

<style scoped>
/* whole row opens the details; the View button stays for keyboard users */
.trade-row {
  cursor: pointer;
}

.desktop-table {
  display: none;
}

@media (min-width: 768px) {
  .desktop-table {
    display: block;
  }
}

.table-container {
  overflow-x: auto;
  border-radius: var(--radius-card);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

table {
  width: 100%;
  min-width: 860px;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 14px;
}

th {
  padding: 12px 14px;
  background: transparent;
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-muted);
  border-bottom: 1px solid var(--color-border);
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
}

th:hover,
th.active {
  color: var(--color-text);
}

td {
  padding: 11px 14px;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

tbody tr:last-child td {
  border-bottom: none;
}

tbody tr:hover td {
  background: var(--color-surface-muted);
}

.r {
  text-align: right;
}

.muted {
  color: var(--color-text-muted);
}

.symbol-cell {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.symbol {
  font-weight: 600;
}

.side {
  font-size: 12px;
  color: var(--color-text-muted);
}

.type-sell {
  color: var(--color-loss-text);
}

.pnl {
  font-weight: 600;
}

.failure-indicator {
  color: var(--color-warning);
  font-size: 10px;
  cursor: help;
}

.sort-arrow {
  margin-left: 4px;
}

.actions-cell {
  text-align: right;
}

.actions-container {
  display: inline-flex;
  gap: 4px;
}

.action-btn {
  min-height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--color-text-muted);
  font-size: 13px;
  font-weight: 500;
}

.action-btn:hover {
  background: var(--color-surface-strong);
  border-color: var(--color-border);
  color: var(--color-text);
}

.view-btn.has-remarks {
  color: var(--color-accent-text);
}

.delete-btn:hover {
  color: var(--color-loss-text);
  border-color: color-mix(in srgb, var(--color-loss) 40%, transparent);
}

.empty-state-cell {
  border: none !important;
  padding: 0 !important;
}
</style>
