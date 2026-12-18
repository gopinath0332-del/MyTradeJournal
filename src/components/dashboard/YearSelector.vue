<template>
  <div class="year-selector">
    <label for="yearSelect">Year:</label>
    <select
      id="yearSelect"
      :value="selectedYear"
      @change="emit('year-change', parseInt(($event.target as HTMLSelectElement)?.value || '0'))"
    >
      <option v-for="year in availableYears" :key="year" :value="year">
        {{ year }}
      </option>
    </select>
  </div>
</template>

<script setup lang="ts">
import type { YearSelectorProps as YearSelectorPropsType } from '../../types/vue'

defineProps<YearSelectorPropsType>()

const emit = defineEmits<{
  'year-change': [year: number]
}>()
</script>

<style scoped>
.year-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.year-selector label {
  font-weight: 500;
  color: var(--color-text-muted);
  font-size: 13px;
}

.year-selector select {
  min-height: 40px;
  width: auto;
  padding: 0 12px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-control);
  background-color: var(--color-surface);
  color: var(--color-text);
  font: 500 14px var(--font-sans);
  cursor: pointer;
}
</style>
