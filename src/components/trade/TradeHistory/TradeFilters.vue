<template>
  <div class="filters">
    <div v-if="!hideDateFilter" class="filter-group date-filter">
      <label for="dateRange">Date Range</label>
      <select id="dateRange" v-model="localFilters.dateRange" @change="emitFilters">
        <option value="7">Last 7 days</option>
        <option value="last-month">Last Month</option>
        <option value="last-3-months">Last 3 Months</option>
        <option value="current-month">Current Month</option>
        <option value="custom">Custom Range</option>
        <option value="all">All time</option>
      </select>
      <div v-if="localFilters.dateRange === 'custom'" class="custom-date-range">
        <div class="date-input">
          <label for="startDate">Start Date</label>
          <input
            id="startDate"
            v-model="localFilters.startDate"
            type="date"
            :max="localFilters.endDate || new Date().toISOString().slice(0, 10)"
            @change="emitFilters"
          >
        </div>
        <div class="date-input">
          <label for="endDate">End Date</label>
          <input
            id="endDate"
            v-model="localFilters.endDate"
            type="date"
            :min="localFilters.startDate"
            :max="(() => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth()+1).padStart(2,'0') + '-' + String(n.getDate()).padStart(2,'0') })()"
            @change="emitFilters"
          >
        </div>
      </div>
    </div>
    <div class="filter-group">
      <label for="symbol">Symbol</label>
      <select id="symbol" v-model="localFilters.symbol" @change="emitFilters">
        <option value="all">All Symbols</option>
        <option v-for="symbol in uniqueSymbols" :key="symbol" :value="symbol">
          {{ symbol }}
        </option>
      </select>
    </div>
    <div class="filter-group">
      <label for="type">Type</label>
      <select id="type" v-model="localFilters.type" @change="emitFilters">
        <option value="all">All Types</option>
        <option value="BUY">Buy</option>
        <option value="SELL">Sell</option>
      </select>
    </div>
    <div v-if="!hideProfitabilityFilter" class="filter-group">
      <label for="profitability">Profitability</label>
      <select id="profitability" v-model="localFilters.profitability" @change="emitFilters">
        <option value="all">All Trades</option>
        <option value="profit">Profitable</option>
        <option value="loss">Loss Making</option>
      </select>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, watch } from 'vue'

interface Filters {
  dateRange: string
  startDate: string
  endDate: string
  symbol: string
  type: string
  profitability: string
}

const props = defineProps<{
  filters: Filters
  uniqueSymbols: string[]
  hideDateFilter?: boolean
  hideProfitabilityFilter?: boolean
}>()

const emit = defineEmits<{
  'update:filters': [value: Filters]
}>()

const localFilters = reactive({ ...props.filters })

watch(() => props.filters, (newFilters) => {
  Object.assign(localFilters, newFilters)
}, { deep: true })

const emitFilters = () => {
  emit('update:filters', { ...localFilters })
}
</script>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.filter-group {
  flex: 1 1 160px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.date-filter {
  flex-basis: 200px;
}

.filter-group label,
.date-input label {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.filter-group select,
.date-input input[type="date"] {
  width: 100%;
  min-height: 40px;
  padding: 0 12px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-control);
  background-color: var(--color-surface);
  color: var(--color-text);
  font-size: 14px;
}

.custom-date-range {
  margin-top: 8px;
  display: flex;
  gap: 10px;
}

.date-input {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
</style>
