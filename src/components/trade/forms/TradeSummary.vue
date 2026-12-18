<template>
  <div class="trade-summary">
    <h3>Charges &amp; P&amp;L</h3>
    <div class="summary-row">
      <div class="summary-label">P&L Amount:</div>
      <div class="summary-value">
        <div class="input-with-prefix">
          <span class="currency-prefix">{{ currencySymbol }}</span>
          <input
            type="text"
            :value="Math.round(pnl.amount * 100000) / 100000"
            step="0.00001"
            :class="{ 'profit': pnl.amount > 0, 'loss': pnl.amount < 0 }"
            inputmode="decimal"
            pattern="^-?[0-9]*\.?[0-9]*$"
            @input="handlePnLAmountChange"
          >
        </div>
      </div>
    </div>
    <div class="summary-row">
      <div class="summary-label">Funding:</div>
      <div class="summary-value">
        <div class="input-with-prefix">
          <span class="currency-prefix">{{ currencySymbol }}</span>
          <input
            type="text"
            :value="fundingCharge ?? ''"
            step="0.00001"
            inputmode="decimal"
            pattern="[0-9]*\.?[0-9]*"
            @input="handleChargeChange('fundingCharge', $event)"
          >
        </div>
      </div>
    </div>
    <div class="summary-row">
      <div class="summary-label">Trading Charge:</div>
      <div class="summary-value">
        <div class="input-with-prefix">
          <span class="currency-prefix">{{ currencySymbol }}</span>
          <input
            type="text"
            :value="tradingCharge ?? ''"
            step="0.00001"
            min="0"
            inputmode="decimal"
            pattern="[0-9]*\.?[0-9]*"
            @input="handleChargeChange('tradingCharge', $event)"
          >
        </div>
      </div>
    </div>
    <div class="summary-row">
      <div class="summary-label">Return %:</div>
      <div class="summary-value" :class="{ 'profit': pnl.percentage > 0, 'loss': pnl.percentage < 0 }">
        {{ pnl.percentage.toFixed(2) }}%
      </div>
    </div>
  </div>
</template>

<script setup>
import { useProfiles } from '@/composables/useProfiles'

const props = defineProps({
  pnl: {
    type: Object,
    required: false,
    default: () => ({
      amount: 0,
      percentage: 0
    })
  },
  capitalUsed: {
    type: Number,
    default: 0
  },
  fundingCharge: {
    type: Number,
    default: null
  },
  tradingCharge: {
    type: Number,
    default: null
  }
})

const { currencySymbol } = useProfiles()

const emit = defineEmits(['update-pnl', 'update-charges'])

const handleChargeChange = (field, event) => {
  emit('update-charges', { field, value: event.target.value })
}

const handlePnLAmountChange = (event) => {
  const rawValue = event.target.value
  const amount = rawValue === '' ? 0 : parseFloat(rawValue)
  const percentage = props.capitalUsed && !isNaN(amount) ? (amount / props.capitalUsed) * 100 : 0
  emit('update-pnl', { amount: rawValue, percentage })
}
</script>

<style scoped>
.trade-summary {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  padding: 20px;
}

.trade-summary h3 {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
}

.summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
}

.summary-row:last-child {
  margin-bottom: 0;
}

.summary-label {
  font-weight: 500;
  color: var(--text-color);
}

.summary-value {
  font-weight: 600;
}

.input-with-prefix {
  position: relative;
  display: flex;
  align-items: center;
}

.currency-prefix {
  position: absolute;
  left: 0.75rem;
  color: var(--fg-6b7280);
  font-weight: 500;
  z-index: 1;
}

.input-with-prefix input {
  padding: 0.5rem 0.75rem 0.5rem 2.5rem;
  border: 1px solid var(--border-color);
  border-radius: 0.375rem;
  font-size: 0.875rem;
  font-weight: 600;
  width: 120px;
}

.input-with-prefix input:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.1);
}

.profit {
  color: var(--color-profit-text);
}

.loss {
  color: var(--color-loss-text);
}

@media (max-width: 768px) {
  .summary-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
  }
}
</style>
