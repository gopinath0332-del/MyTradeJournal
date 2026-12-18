<template>
  <div v-if="isCryptoProfile" class="trade-counter" :class="urgencyClass">
    <span class="counter-label">Trades left</span>
    <span class="counter-value num">
      <strong>{{ remainingTrades }}</strong><span class="counter-max">/{{ maxTrades }}</span>
    </span>
    <div
      class="progress-track"
      role="progressbar"
      :aria-valuenow="usedTrades"
      aria-valuemin="0"
      :aria-valuemax="maxTrades"
      :aria-label="`${usedTrades} of ${maxTrades} trades used`"
    >
      <div class="progress-fill" :style="{ width: progressPercent + '%' }" />
    </div>
    <span class="counter-used">{{ usedTrades }} used · {{ progressPercent }}%</span>
    <button
      class="reset-btn"
      title="Reset trade counter"
      aria-label="Reset trade counter"
      @click="showResetConfirm = true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      ><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
    </button>

    <!-- Reset Confirmation Modal -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="showResetConfirm" class="reset-overlay" @click.self="showResetConfirm = false">
          <div class="reset-modal">
            <div class="reset-modal-header">
              <h4>↻ Reset Trade Counter</h4>
            </div>
            <div class="reset-modal-body">
              <p>Reset your trade counter back to:</p>
              <div class="reset-input-group">
                <input
                  v-model.number="resetValue"
                  type="number"
                  min="1"
                  max="999"
                  class="reset-input"
                >
                <span class="reset-input-label">trades</span>
              </div>
            </div>
            <div class="reset-modal-footer">
              <button class="btn-cancel" @click="showResetConfirm = false">Cancel</button>
              <button class="btn-reset" @click="handleReset">Reset Counter</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useProfiles } from '@/composables/useProfiles'
import { useEscapeKey } from '@/composables/useEscapeKey'

const { activeProfile, updateProfile } = useProfiles()

const showResetConfirm = ref(false)
useEscapeKey(() => showResetConfirm.value, () => { showResetConfirm.value = false })
const resetValue = ref(100)

// Show trade counter only when explicitly enabled via the profile setting flag
const isCryptoProfile = computed(() => {
  return activeProfile.value?.settings?.showTradeCounter === true
})

const maxTrades = computed(() => {
  return activeProfile.value?.settings?.tradeCounterMax || 100
})

const remainingTrades = computed(() => {
  // If tradeCounter is not set yet, initialize it to maxTrades
  const counter = activeProfile.value?.settings?.tradeCounter
  return counter !== undefined && counter !== null ? counter : maxTrades.value
})

const usedTrades = computed(() => {
  return maxTrades.value - remainingTrades.value
})

const progressPercent = computed(() => {
  if (maxTrades.value === 0) return 0
  return Math.round((usedTrades.value / maxTrades.value) * 100)
})

const urgencyClass = computed(() => {
  const remaining = remainingTrades.value
  const max = maxTrades.value
  const ratio = remaining / max

  if (remaining <= 0) return 'depleted'
  if (ratio <= 0.1) return 'critical'
  if (ratio <= 0.25) return 'warning'
  if (ratio <= 0.5) return 'caution'
  return 'healthy'
})

// Reset counter
const handleReset = async() => {
  if (!activeProfile.value?.id) return

  try {
    await updateProfile(activeProfile.value.id, {
      settings: {
        ...activeProfile.value.settings,
        tradeCounter: resetValue.value,
        tradeCounterMax: resetValue.value
      }
    })
    showResetConfirm.value = false
  } catch {
    // Error handled by composable
  }
}

// Expose decrement function for external use
const decrementCounter = async() => {
  if (!activeProfile.value?.id || !isCryptoProfile.value) return

  const current = remainingTrades.value
  const newCount = Math.max(0, current - 1)

  try {
    await updateProfile(activeProfile.value.id, {
      settings: {
        ...activeProfile.value.settings,
        tradeCounter: newCount
      }
    })
  } catch {
    // Error handled by composable
  }
}

defineExpose({ decrementCounter })
</script>

<style scoped>
/* One slim row: the count matters, not the space */
.trade-counter {
  --tc: var(--color-profit);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  padding: 10px 12px 10px 16px;
  border-radius: var(--radius-card);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.trade-counter.caution { --tc: var(--color-warning); }
.trade-counter.warning { --tc: var(--color-warning); }
.trade-counter.critical,
.trade-counter.depleted { --tc: var(--color-loss); }

.counter-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.counter-value strong {
  font-size: 18px;
  font-weight: 600;
  color: var(--tc);
}

.counter-max {
  font-size: 13px;
  color: var(--color-text-muted);
}

.progress-track {
  flex: 1 1 120px;
  height: 6px;
  border-radius: 999px;
  background: var(--color-surface-strong);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--tc);
  transition: width 0.3s ease;
}

.counter-used {
  font-size: 12px;
  color: var(--color-text-muted);
  white-space: nowrap;
}

.reset-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
}

.reset-btn:hover {
  background: var(--color-surface-strong);
  color: var(--color-text);
}

.reset-btn svg {
  width: 16px;
  height: 16px;
}

/* phones: bar takes its own line under the count */
@media (max-width: 480px) {
  .progress-track {
    order: 5;
    flex-basis: 100%;
  }

  .counter-used {
    display: none;
  }

  .reset-btn {
    margin-left: auto;
  }
}

.reset-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  padding: 1rem;
}

.reset-modal {
  background: var(--bg-ffffff);
  border-radius: var(--radius-card);
  max-width: 380px;
  width: 100%;
  box-shadow: 0 0 0 1px var(--color-border);
  overflow: hidden;
}

.reset-modal-header {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--bd-e5e7eb);
}

.reset-modal-header h4 {
  margin: 0;
  font-size: 1.125rem;
  color: var(--fg-111827);
}

.reset-modal-body {
  padding: 1.5rem;
}

.reset-modal-body p {
  margin: 0 0 1rem;
  color: var(--fg-4b5563);
}

.reset-input-group {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.reset-input {
  width: 100px;
  padding: 0.625rem 0.75rem;
  border: 2px solid var(--bd-e5e7eb);
  border-radius: var(--radius-control);
  font-size: 1.25rem;
  font-weight: 600;
  text-align: center;
  color: var(--fg-111827);
  transition: border-color 0.2s;
}

.reset-input:focus {
  outline: none;
  border-color: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.1);
}

.reset-input-label {
  color: var(--fg-6b7280);
  font-size: 0.875rem;
}

.reset-modal-footer {
  display: flex;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  border-top: 1px solid var(--bd-e5e7eb);
  justify-content: flex-end;
}

.btn-cancel {
  padding: 0.5rem 1.25rem;
  border: 1px solid var(--bd-d1d5db);
  border-radius: var(--radius-control);
  background: var(--bg-ffffff);
  color: var(--fg-374151);
  cursor: pointer;
  font-weight: 500;
  transition: all 0.2s;
}

.btn-cancel:hover {
  background: var(--bg-f3f4f6);
}

.btn-reset {
  padding: 0.5rem 1.25rem;
  border: none;
  border-radius: var(--radius-control);
  background: #10b981;
  color: #ffffff;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.2s;
}

.btn-reset:hover {
  background: #059669;
  box-shadow: 0 0 0 1px var(--color-border);
}

/* Modal transitions */
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}

.modal-enter-active .reset-modal,
.modal-leave-active .reset-modal {
  transition: transform 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .reset-modal {
  transform: scale(0.95);
}

.modal-leave-to .reset-modal {
  transform: scale(0.95);
}

/* Mobile responsive */
@media (max-width: 480px) {
  .trade-counter-card {
    padding: 1rem;
  }

  .counter-value {
    font-size: 2rem;
  }

  .counter-title {
    font-size: 0.75rem;
  }
}
</style>
