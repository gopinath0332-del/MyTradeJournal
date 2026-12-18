<template>
  <div class="tabs-container">
    <div class="tabs" role="tablist" aria-label="Trade status">
      <button
        role="tab"
        class="tab-button"
        :class="{ active: activeTab === 'open' }"
        :aria-selected="activeTab === 'open'"
        @click="$emit('update:activeTab', 'open')"
      >
        Open <span class="count num">{{ openCount }}</span>
      </button>
      <button
        role="tab"
        class="tab-button"
        :class="{ active: activeTab === 'closed' }"
        :aria-selected="activeTab === 'closed'"
        @click="$emit('update:activeTab', 'closed')"
      >
        Closed <span class="count num">{{ closedCount }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  activeTab: 'open' | 'closed'
  openCount: number
  closedCount: number
}>()

defineEmits<{
  'update:activeTab': [value: 'open' | 'closed']
}>()
</script>

<style scoped>
.tabs {
  display: flex;
  gap: 24px;
  border-bottom: 1px solid var(--color-border);
}

.tab-button {
  min-height: 44px;
  padding: 0 2px;
  border: 0;
  border-bottom: 2px solid transparent;
  border-radius: 0;
  background: transparent;
  color: var(--color-text-muted);
  font: 500 14px var(--font-sans);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.tab-button:hover {
  background: transparent;
  color: var(--color-text);
  border-color: transparent;
  border-bottom-color: var(--color-border-strong);
}

.tab-button.active {
  color: var(--color-text);
  font-weight: 600;
  border-bottom-color: var(--color-focus);
}

.count {
  padding: 1px 7px;
  border-radius: 10px;
  background: var(--color-surface-strong);
  font-size: 12px;
}

.tab-button.active .count {
  background: var(--color-accent-soft);
  color: var(--color-accent-text);
}
</style>
