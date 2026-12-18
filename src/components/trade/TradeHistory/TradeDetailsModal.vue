<template>
  <div v-if="trade" class="modal" @click.self="$emit('close')">
    <div
      class="modal-content"
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-title"
    >
      <div class="details-head">
        <h3 id="details-title">
          {{ trade.symbol }}
        </h3>
        <span class="chip-cash">{{ trade.type }}</span>
        <span v-if="trade.fundingType === 'MTF'" class="chip-mtf">MTF</span>
        <button
          type="button"
          class="close-x"
          aria-label="Close"
          @click="$emit('close')"
        >
          ×
        </button>
      </div>

      <section v-if="trade.exitDate || trade.exitPrice" class="pnl-hero" aria-label="Profit and loss">
        <div class="pnl-net">
          <span class="pnl-label">Net P&amp;L</span>
          <span class="num pnl-value" :class="pnlClass(trade.pnlAmount)">
            {{ pnlArrow(trade.pnlAmount) }} {{ formatSignedINR(trade.pnlAmount) }}
          </span>
          <span class="num" :class="pnlClass(trade.pnlPercentage)">
            {{ trade.pnlPercentage > 0 ? '+' : '' }}{{ (trade.pnlPercentage || 0).toFixed(2) }}% on {{ formatINR(trade.capitalUsed) }}
          </span>
        </div>
        <dl class="pnl-breakdown">
          <div>
            <dt>Price move</dt>
            <dd class="num">
              {{ formatSignedINR(grossPnl) }}
            </dd>
          </div>
          <div v-if="trade.fundingType === 'MTF'">
            <dt>MTF interest</dt>
            <dd class="num">
              {{ formatSignedINR(-(trade.interestPaid || 0)) }}
            </dd>
          </div>
          <div v-if="trade.fundingCharge">
            <dt>Funding</dt>
            <dd class="num">
              {{ formatSignedINR(trade.fundingCharge) }}
            </dd>
          </div>
          <div>
            <dt>Charges</dt>
            <dd class="num">
              {{ formatSignedINR(-(trade.tradingCharge || 0)) }}
            </dd>
          </div>
        </dl>
      </section>

      <div class="trade-details">
        <div class="detail-row">
          <span class="label">Symbol:</span>
          <span class="value">{{ trade.symbol }}</span>
        </div>
        <div class="detail-row">
          <span class="label">Contract:</span>
          <span class="value">{{ trade.contract }}</span>
        </div>
        <div class="detail-row">
          <span class="label">Type:</span>
          <span
            class="value"
            :class="{ 'type-buy': trade.type === 'BUY', 'type-sell': trade.type === 'SELL' }"
          >
            {{ trade.type }}
          </span>
        </div>
        <div v-if="trade.fundingType" class="detail-row">
          <span class="label">Funding Type:</span>
          <span class="value funding-type">
            {{ formatFundingType(trade.fundingType) }}
          </span>
        </div>

        <!-- MTF Details Section -->
        <div v-if="trade.fundingType === 'MTF' && (trade.mtfLeverage || trade.investedAmount)" class="mtf-details-section">
          <div class="section-header">MTF Leverage Details</div>

          <div v-if="trade.mtfLeverage" class="detail-row">
            <span class="label">Leverage:</span>
            <span class="value">{{ trade.mtfLeverage }}x</span>
          </div>

          <div v-if="trade.investedAmount" class="detail-row">
            <span class="label">Your Investment:</span>
            <span class="value highlight-blue">{{ formatVal(trade.investedAmount) }}</span>
          </div>

          <div v-if="trade.borrowedAmount || (trade.capitalUsed && trade.investedAmount)" class="detail-row">
            <span class="label">Borrowed from Zerodha:</span>
            <span class="value highlight-orange">{{ formatVal(trade.borrowedAmount || (trade.capitalUsed - (trade.investedAmount || 0))) }}</span>
          </div>

          <div v-if="trade.interestPaid" class="detail-row">
            <span class="label">Interest Paid:</span>
            <span class="value highlight-red">{{ formatVal(trade.interestPaid) }}</span>
          </div>
        </div>
        <div class="detail-row">
          <span class="label">Entry Date:</span>
          <span class="value">{{ formatDate(trade.entryDate) }}</span>
        </div>
        <div class="detail-row">
          <span class="label">Exit Date:</span>
          <span class="value">{{ formatDate(trade.exitDate) }}</span>
        </div>
        <div class="detail-row">
          <span class="label">Entry Price:</span>
          <span class="value">{{ formatVal(trade.entryPrice) }}</span>
        </div>
        <div class="detail-row">
          <span class="label">Exit Price:</span>
          <span class="value">{{ formatVal(trade.exitPrice) }}</span>
        </div>
        <div class="detail-row">
          <span class="label">Size:</span>
          <span class="value">{{ trade.lots }}</span>
        </div>
        <div class="detail-row">
          <span class="label">Capital Used:</span>
          <span class="value">{{ formatVal(trade.capitalUsed) }}</span>
        </div>
        <template v-if="!(trade.exitDate || trade.exitPrice)">
          <div class="detail-row">
            <span class="label">Funding:</span>
            <span class="value">{{ formatVal(trade.fundingCharge) }}</span>
          </div>
          <div class="detail-row">
            <span class="label">Trading Fees:</span>
            <span class="value">{{ formatVal(trade.tradingCharge) }}</span>
          </div>
        </template>
        <div class="detail-row">
          <span class="label">Days Held:</span>
          <span class="value">{{ trade.daysHeld }}</span>
        </div>
        <div v-if="trade.strategy" class="detail-row">
          <span class="label">Strategy:</span>
          <span class="value">{{ trade.strategy }}</span>
        </div>
        <div v-if="trade.remarks" class="detail-row">
          <span class="label">Remarks:</span>
          <span class="value">{{ trade.remarks }}</span>
        </div>
        <div v-if="trade.notes" class="detail-notes">
          <span class="label">Notes:</span>
          <p class="value">{{ trade.notes }}</p>
        </div>
        <div v-if="trade.lessonsLearned" class="detail-notes">
          <span class="label">Lessons Learned:</span>
          <p class="value">{{ trade.lessonsLearned }}</p>
        </div>

        <!-- Partial Exits -->
        <div v-if="trade.partialExits && trade.partialExits.length > 0" class="detail-partial-exits">
          <span class="label">Partial Exits:</span>
          <div class="partial-exits-table">
            <div class="partial-exit-header">
              <span>Date</span>
              <span>Price</span>
              <span>Lots</span>
            </div>
            <div
              v-for="(exit, index) in trade.partialExits"
              :key="index"
              class="partial-exit-row"
            >
              <span>{{ formatDate(exit.date) }}</span>
              <span>{{ formatVal(exit.price) }}</span>
              <span>{{ exit.lots }}</span>
            </div>
          </div>
        </div>

        <!-- Failure Mode Analysis (for losing trades) -->
        <div v-if="trade.failureModes && trade.failureModes.length > 0" class="detail-failure-modes">
          <span class="label">Failure Analysis:</span>
          <div class="failure-tags">
            <span
              v-for="modeId in trade.failureModes"
              :key="modeId"
              class="failure-tag"
              :style="{ '--tag-color': getFailureModeColor(modeId) }"
            >
              {{ getFailureModeIcon(modeId) }} {{ getFailureModeLabel(modeId) }}
            </span>
          </div>
          <div v-if="trade.failureNotes" class="failure-notes-section">
            <p class="value">{{ trade.failureNotes }}</p>
          </div>
          <div v-if="trade.failureConfidence" class="failure-confidence">
            <span class="confidence-label">Analysis Confidence:</span>
            <span class="confidence-stars">
              <span v-for="i in 5" :key="i" class="star">
                {{ i <= (trade.failureConfidence || 0) ? '' : '' }}
              </span>
            </span>
          </div>
        </div>
      </div>
      <button class="close-btn" @click="$emit('close')">Close</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { formatDate, formatCurrency } from './tradeHistoryUtils'
import { getFailureModeById } from '@/types/failureMode'
import { useProfiles } from '@/composables/useProfiles'
import { formatINR, formatSignedINR, pnlArrow, pnlClass } from '@/utils/money'

const { currencySymbol } = useProfiles()
const formatVal = (val: number | null | undefined) => formatCurrency(val, currencySymbol.value)

const formatFundingType = (fundingType: string): string => {
  const fundingMap: Record<string, string> = {
    'MTF': 'MTF (Margin Trade Funding)',
    'CASH': 'Cash',
    'MARGIN': 'Margin',
    'MARGIN_PLUS': 'Margin+'
  }
  return fundingMap[fundingType] || fundingType
}

interface Trade {
  id: string
  symbol: string
  contract?: string
  type: string
  entryDate: string
  exitDate: string
  entryPrice: number
  exitPrice: number
  lots: number
  capitalUsed: number
  pnlAmount: number
  pnlPercentage: number
  fundingCharge?: number
  tradingCharge?: number
  fundingType?: string
  mtfLeverage?: number
  investedAmount?: number
  borrowedAmount?: number
  interestPaid?: number
  partialExits?: { date: string; price: number; lots: number }[]
  daysHeld: number
  strategy?: string
  remarks?: string
  notes?: string
  lessonsLearned?: string
  failureModes?: string[]
  failureNotes?: string
  failureConfidence?: number
}

const props = defineProps<{
  trade: Trade | null
}>()

const emit = defineEmits<{
  close: []
}>()

// Net P&L minus funding plus charges and MTF interest: what the price move alone made
const grossPnl = computed(() => {
  const t = props.trade
  if (!t) return 0
  const interest = t.fundingType === 'MTF' ? (t.interestPaid || 0) : 0
  return Math.round(((t.pnlAmount || 0) - (t.fundingCharge || 0) + (t.tradingCharge || 0) + interest) * 100) / 100
})

const onKeydown = (e: KeyboardEvent): void => {
  if (e.key === 'Escape' && props.trade) emit('close')
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))

// Helper functions for failure modes
const getFailureModeIcon = (modeId: string): string => {
  return getFailureModeById(modeId)?.icon || ''
}

const getFailureModeLabel = (modeId: string): string => {
  return getFailureModeById(modeId)?.label || modeId
}

const getFailureModeColor = (modeId: string): string => {
  return getFailureModeById(modeId)?.color || '#6b7280'
}
</script>

<style scoped>
.details-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}

.details-head h3 {
  margin: 0;
  font-size: 20px;
}

.close-x {
  margin-left: auto;
  min-width: 40px;
  min-height: 40px;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 22px;
  color: var(--color-text-muted);
}

.pnl-hero {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 32px;
  padding: 16px;
  margin-bottom: 16px;
  border-radius: var(--radius-card);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
}

.pnl-net {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pnl-label,
.pnl-breakdown dt {
  font-size: 12px;
  color: var(--color-text-muted);
}

.pnl-value {
  font-size: 26px;
  font-weight: 600;
}

.pnl-breakdown {
  flex: 1 1 200px;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 12px;
}

.pnl-breakdown dd {
  margin: 2px 0 0;
}

.modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background: var(--bg-ffffff);
  padding: 30px;
  border-radius: var(--radius-card);
  max-width: 600px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}

.trade-details {
  margin-top: 20px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid var(--bd-e2e8f0);
}

.detail-row:last-child {
  border-bottom: none;
}

.label {
  color: var(--color-text-muted);
  font-weight: 500;
}

.value {
  font-weight: 600;
}

.value.profit {
  color: var(--color-accent-text);
}

.value.loss {
  color: var(--color-loss-text);
}

.value.type-buy {
  color: var(--color-accent-text);
}

.value.type-sell {
  color: var(--color-loss-text);
}

.detail-notes {
  margin-top: 20px;
}

.detail-notes .label {
  display: block;
  margin-bottom: 10px;
}

.detail-notes .value {
  white-space: pre-wrap;
  background: var(--bg-f8fafc);
  padding: 15px;
  border-radius: 4px;
  font-weight: normal;
}

/* Partial Exits Styles */
.detail-partial-exits {
  margin-top: 20px;
  padding: 16px;
  background: var(--bg-f8fafc);
  border: 1px solid var(--bd-e2e8f0);
  border-radius: 6px;
}

.detail-partial-exits > .label {
  display: block;
  margin-bottom: 12px;
  font-weight: 600;
  color: var(--fg-374151);
}

.partial-exits-table {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.partial-exit-header,
.partial-exit-row {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 8px;
  padding: 6px 8px;
  font-size: 0.875rem;
}

.partial-exit-header {
  font-weight: 600;
  color: var(--fg-6b7280);
  border-bottom: 1px solid var(--bd-e2e8f0);
  padding-bottom: 8px;
}

.partial-exit-row {
  background: var(--bg-ffffff);
  border-radius: 4px;
  border: 1px solid var(--bd-e2e8f0);
  color: var(--fg-374151);
}

/* Failure Mode Styles */
.detail-failure-modes {
  margin-top: 20px;
  padding: 20px;
  background: var(--bg-fef2f2);
  border: 2px solid var(--bd-fecaca);
  border-radius: 6px;
}

.detail-failure-modes .label {
  display: block;
  margin-bottom: 12px;
  color: var(--fg-991b1b);
  font-weight: 600;
  font-size: 1.05rem;
}

.failure-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.failure-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: var(--bg-ffffff);
  border: 2px solid var(--tag-color);
  color: var(--tag-color);
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 600;
}

.failure-notes-section {
  margin-top: 12px;
  padding: 12px;
  background: var(--bg-ffffff);
  border-radius: var(--radius-card);
  border-left: 4px solid #ef4444;
}

.failure-notes-section .value {
  margin: 0;
  color: var(--fg-374151);
  line-height: 1.6;
  white-space: pre-wrap;
}

.failure-confidence {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.confidence-label {
  font-size: 0.875rem;
  color: var(--fg-6b7280);
  font-weight: 500;
}

.confidence-stars {
  display: flex;
  gap: 2px;
}

.confidence-stars .star {
  color: #f59e0b;
  font-size: 1.125rem;
}

.close-btn {
  margin-top: 20px;
  width: 100%;
  padding: 10px;
  background-color: var(--bg-e2e8f0);
  border: none;
  border-radius: var(--radius-control);
  cursor: pointer;
  font-weight: 500;
}

.close-btn:hover {
  background-color: var(--bg-cbd5e1);
}

/* Mobile Modal Optimizations */
@media (max-width: 767px) {
  .modal-content {
    padding: 16px;
    max-width: 95%;
    width: 95%;
    margin: 10px;
    max-height: 85vh;
    border-radius: var(--radius-card);
  }

  .modal-content h3 {
    font-size: 1.1rem;
    margin: 0 0 16px 0;
    text-align: center;
    color: var(--fg-1e293b);
  }

  .trade-details {
    margin-top: 12px;
  }

  .detail-row {
    padding: 8px 0;
    font-size: 0.9rem;
    align-items: center;
  }

  .detail-row .label {
    font-size: 0.85rem;
    color: var(--color-text-muted);
    font-weight: 500;
    flex-shrink: 0;
    min-width: 85px;
  }

  .detail-row .value {
    font-size: 0.9rem;
    font-weight: 600;
    text-align: right;
    word-break: break-word;
  }

  .detail-notes {
    margin-top: 16px;
  }

  .detail-notes .label {
    font-size: 0.85rem;
    margin-bottom: 6px;
    font-weight: 600;
  }

  .detail-notes .value {
    padding: 10px;
    font-size: 0.85rem;
    line-height: 1.4;
    border-radius: 6px;
    background: var(--bg-f1f5f9);
  }

  .close-btn {
    margin-top: 16px;
    padding: 12px;
    font-size: 0.9rem;
    font-weight: 600;
    border-radius: var(--radius-control);
    background-color: var(--color-accent);
    color: white;
    touch-action: manipulation;
    min-height: 44px;
  }

  .close-btn:hover {
    background-color: var(--color-accent);
  }
}

/* MTF Details Section Styles */
.mtf-details-section {
  margin-top: 20px;
  padding: 16px;
  background: var(--bg-fff7ed);
  border: 2px solid #f59e0b;
  border-radius: var(--radius-card);
}

.section-header {
  display: flex;
  align-items: center;
  font-weight: 700;
  color: var(--fg-92400e);
  margin-bottom: 12px;
  font-size: 1rem;
}

.mtf-details-section .detail-row {
  border-bottom-color: var(--bd-fde68a);
}

.value.highlight-blue {
  color: var(--color-accent-text);
  font-weight: 700;
}

.value.highlight-orange {
  color: #d97706;
  font-weight: 700;
}

.value.highlight-red {
  color: var(--color-loss-text);
  font-weight: 700;
}

.value.funding-type {
  background: var(--bg-fef3c7);
  padding: 4px 8px;
  border-radius: 4px;
  font-weight: 600;
  color: var(--fg-92400e);
}
</style>
