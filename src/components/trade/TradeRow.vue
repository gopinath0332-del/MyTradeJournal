<template>
  <tr
    class="trade-row"
    :class="{ 'profit': trade.pnlAmount > 0, 'loss': trade.pnlAmount < 0 }"
  >
    <td>{{ formatDate(trade.entryDate) }}</td>
    <td>{{ trade.symbol }}</td>
    <td :class="{ 'type-buy': trade.type === 'BUY', 'type-sell': trade.type === 'SELL' }">
      {{ trade.type }}
    </td>
    <td>{{ formatCurrency(trade.entryPrice) }}</td>
    <td>{{ formatCurrency(trade.exitPrice) }}</td>
    <td :class="{ 'profit': trade.pnlAmount > 0, 'loss': trade.pnlAmount < 0 }">
      {{ formatCurrency(trade.pnlAmount) }}
    </td>
    <td class="actions-cell">
      <div class="actions-container">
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
    </td>
  </tr>
</template>

<script setup>
defineProps({
  trade: {
    type: Object,
    required: true
  }
})

defineEmits(['view', 'edit', 'delete'])

// Format date
const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

// Format currency
const formatCurrency = (amount) => {
  if (amount === null || amount === undefined) return ''
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount)
}
</script>

<style scoped>
.trade-row {
  height: 60px; /* Fixed height for virtual scrolling */
}

.trade-row:hover {
  background-color: var(--bg-f1f5f9);
}

.trade-row.profit {
  background-color: rgba(37, 99, 235, 0.05);
}

.trade-row.loss {
  background-color: rgba(239, 68, 68, 0.05);
}

td {
  padding: 8px;
  border-top: 1px solid var(--bd-e2e8f0);
  white-space: nowrap;
  font-size: 0.875rem;
  vertical-align: middle;
}

@media (min-width: 768px) {
  .trade-row {
    height: 70px;
  }

  td {
    padding: 12px;
    font-size: 1rem;
  }
}

.type-buy {
  color: var(--color-accent-text);
}

.type-sell {
  color: var(--color-loss-text);
}

td.profit {
  color: var(--color-accent-text);
  font-weight: 600;
}

td.loss {
  color: var(--color-loss-text);
  font-weight: 600;
}

.actions-cell {
  min-width: 200px;
}

.actions-container {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  justify-content: center;
}

@media (min-width: 768px) {
  .actions-container {
    justify-content: flex-start;
    flex-wrap: nowrap;
    gap: 0;
  }
}

.action-btn {
  padding: 6px 10px;
  margin: 2px;
  border-radius: var(--radius-control);
  cursor: pointer;
  font-size: 12px;
  min-height: 36px;
  min-width: 60px;
  touch-action: manipulation;
  display: inline-block;
  border: none;
}

@media (min-width: 768px) {
  .action-btn {
    padding: 4px 8px;
    margin: 0 4px;
    font-size: 14px;
    min-height: auto;
    min-width: auto;
  }
}

.view-btn {
  background-color: var(--bg-e5e7eb);
  color: var(--fg-374151);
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
  background-color: #f59e0b;
  color: white;
}

.edit-btn:hover {
  background-color: #d97706;
}

.delete-btn {
  background-color: #ef4444;
  color: white;
}

.delete-btn:hover {
  background-color: #dc2626;
}
</style>


