<template>
  <div ref="selectorRef" class="profile-selector">
    <button
      class="selector-trigger"
      :class="{ active: isOpen }"
      aria-haspopup="true"
      :aria-expanded="isOpen"
      :aria-label="activeProfile ? `Profile: ${activeProfile.name} (${activeProfile.type}). Switch profile` : 'Select profile'"
      @click="toggleDropdown"
    >
      <span v-if="activeProfile" class="profile-info">
        <span class="type-dot" :class="`dot-${activeProfile.type}`" aria-hidden="true" />
        <span class="profile-name">{{ activeProfile.name }}</span>
        <span class="profile-type">{{ activeProfile.type }}</span>
      </span>
      <span v-else class="profile-info">
        <span class="type-dot" aria-hidden="true" />
        <span class="profile-name">Select profile</span>
      </span>
      <svg
        class="dropdown-arrow"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      ><path d="M6 9l6 6 6-6" /></svg>
    </button>

    <Transition name="dropdown">
      <div v-if="isOpen" class="dropdown-menu">
        <div class="dropdown-header">
          <h4>Switch Profile</h4>
        </div>

        <div class="profile-list">
          <button
            v-for="profile in activeProfiles"
            :key="profile.id"
            class="profile-option"
            :class="{ active: profile.id === activeProfileId }"
            @click="selectProfile(profile.id!)"
          >
            <span class="option-icon">{{ profile.icon || getTypeIcon(profile.type) }}</span>
            <div class="option-info">
              <span class="option-name">{{ profile.name }}</span>
              <span class="option-type">{{ profile.type }}</span>
            </div>
            <span v-if="profile.id === activeProfileId" class="check-mark">✓</span>
          </button>
        </div>

        <div class="dropdown-footer">
          <button class="manage-btn" @click="openManager">
            Manage profiles
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useProfiles } from '@/composables/useProfiles'

const emit = defineEmits<{
  openManager: []
}>()

const { activeProfile, activeProfiles, activeProfileId, switchProfile } = useProfiles()

const isOpen = ref(false)
const selectorRef = ref(null)

function toggleDropdown() {
  isOpen.value = !isOpen.value
}

function closeDropdown() {
  isOpen.value = false
}

async function selectProfile(profileId: string) {
  if (profileId !== activeProfileId.value) {
    await switchProfile(profileId)
  }
  closeDropdown()
}

function openManager() {
  closeDropdown()
  emit('openManager')
}

function getTypeIcon(type: string): string {
  const icons: Record<string, string> = {
    live: '🔴',
    paper: '📝',
    strategy: '🎯',
    custom: '⚙️'
  }
  return icons[type] || '📊'
}

// Close dropdown when clicking outside
// @ts-ignore
function handleClickOutside(event) {
  // @ts-ignore
  if (selectorRef.value && !selectorRef.value.contains(event.target)) {
    closeDropdown()
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})
</script>

<style scoped>
.profile-selector {
  position: relative;
  display: inline-block;
  max-width: 100%;
}

.selector-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 6px 12px;
  background: var(--color-surface);
  border: 1px solid var(--color-border-strong);
  border-radius: 999px;
  color: var(--color-text);
  cursor: pointer;
  font-size: 14px;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.selector-trigger:hover,
.selector-trigger.active {
  background: var(--color-surface-strong);
  border-color: var(--color-focus);
}

.type-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-text-muted);
}

.dot-live { background: var(--color-profit); }
.dot-paper { background: var(--color-info); }
.dot-strategy { background: var(--color-warning); }

.profile-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.profile-icon {
  font-size: 1.2rem;
}

.profile-name {
  font-weight: 500;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
  color: var(--color-text);
}

.profile-type {
  font-size: 0.75rem;
  padding: 0.15rem 0.4rem;
  background: var(--color-surface-muted);
  border-radius: var(--radius-chip);
  text-transform: uppercase;
  color: var(--color-text-muted);
  font-weight: 600;
}

.dropdown-arrow {
  flex: none;
  width: 16px;
  height: 16px;
  transition: transform 0.2s ease;
  color: var(--fg-6b7280);
}

.selector-trigger.active .dropdown-arrow {
  transform: rotate(180deg);
}

.dropdown-menu {
  position: absolute;
  top: calc(100% + 0.5rem);
  left: 0;
  background: var(--bg-ffffff);
  border: 1px solid var(--bd-e5e7eb);
  border-radius: 6px;
  min-width: 280px;
  z-index: 1000;
}

.dropdown-header {
  padding: 1rem;
  border-bottom: 1px solid var(--bd-e5e7eb);
}

.dropdown-header h4 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--fg-6b7280);
}

.profile-list {
  max-height: 300px;
  overflow-y: auto;
  padding: 0.5rem 0;
}

.profile-option {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.75rem 1rem;
  background: none;
  border: none;
  color: var(--fg-1f2937);
  cursor: pointer;
  transition: background 0.2s ease;
  text-align: left;
}

.profile-option:hover {
  background: var(--bg-f9fafb);
}

.profile-option.active {
  background: var(--bg-f0fdf4);
  color: var(--fg-166534);
}

.option-icon {
  font-size: 1.3rem;
}

.option-info {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  flex: 1;
}

.option-name {
  font-weight: 500;
  font-size: 0.95rem;
  color: var(--fg-111827);
}

.option-type {
  font-size: 0.7rem;
  color: var(--fg-6b7280);
  text-transform: uppercase;
}

.check-mark {
  color: var(--color-profit-text);
  font-size: 1.2rem;
  font-weight: bold;
}

.dropdown-footer {
  padding: 0.5rem;
  border-top: 1px solid var(--bd-e5e7eb);
}

.manage-btn {
  width: 100%;
  padding: 0.6rem;
  background: var(--bg-f9fafb);
  border: 1px solid var(--bd-e5e7eb);
  border-radius: var(--radius-control);
  color: var(--fg-374151);
  cursor: pointer;
  font-size: 0.85rem;
  transition: all 0.2s ease;
  font-weight: 500;
}

.manage-btn:hover {
  background: var(--bg-f3f4f6);
  border-color: #10b981;
  color: var(--fg-166534);
}

/* Dropdown transition */
.dropdown-enter-active,
.dropdown-leave-active {
  transition: all 0.2s ease;
}

.dropdown-enter-from {
  opacity: 0;
  transform: translateY(-10px);
}

.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* Mobile responsive */
@media (max-width: 768px) {
  .selector-trigger {
    padding: 0.4rem 0.75rem;
  }

  /* phone header is tight: the name matters more than the type chip */
  .profile-type {
    display: none;
  }

  .profile-name {
    max-width: 100px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dropdown-menu {
    min-width: 240px;
  }
}
</style>
