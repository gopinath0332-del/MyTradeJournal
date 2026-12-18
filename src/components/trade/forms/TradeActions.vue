<template>
  <div class="trade-actions">
    <div class="form-actions">
      <button
        v-if="showCancel"
        type="button"
        class="cancel-button"
        :disabled="isSubmitting"
        @click="$emit('cancel')"
      >
        Cancel
      </button>
      <button
        type="submit"
        class="submit-button"
        :disabled="isSubmitting"
      >
        <span v-if="isSubmitting">
          <span class="spinner-small" />
          {{ isEditMode ? 'Saving...' : 'Logging...' }}
        </span>
        <span v-else>{{ isEditMode ? 'Save Changes' : 'Log Trade' }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
const _props = defineProps({
  isSubmitting: {
    type: Boolean,
    default: false
  },
  isEditMode: {
    type: Boolean,
    default: false
  },
  showCancel: {
    type: Boolean,
    default: true
  }
})

defineEmits(['cancel'])
</script>

<style scoped>
.form-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
}

@media (max-width: 768px) {
  .form-actions {
    flex-direction: column-reverse;
    gap: 0.5rem;
  }
}

.cancel-button, .submit-button {
  flex: 1;
  min-height: 44px;
  padding: 0 16px;
  border-radius: var(--radius-control);
  font-weight: 600;
  font-size: 15px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.cancel-button {
  background-color: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border-strong);
}

.cancel-button:hover:not(:disabled) {
  background-color: var(--bg-f3f4f6);
}

.submit-button {
  flex: 2;
  background-color: var(--color-accent);
  color: #fff;
  border: 1px solid var(--color-accent);
}

.submit-button:hover:not(:disabled) {
  background-color: var(--color-accent-hover);
}

.cancel-button:disabled, .submit-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spinner-small {
  width: 16px;
  height: 16px;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 768px) {
  .cancel-button, .submit-button {
    width: 100%;
  }
}
</style>
