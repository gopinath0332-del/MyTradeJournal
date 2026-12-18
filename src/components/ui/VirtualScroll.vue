<template>
  <div class="virtual-scroll-container" :style="{ height: containerHeight + 'px' }">
    <div
      ref="scrollContainer"
      class="scroll-container"
      :style="{ height: containerHeight + 'px', overflow: 'auto' }"
      @scroll="handleScroll"
    >
      <!-- Virtual spacer for items before visible range -->
      <div :style="{ height: startOffset + 'px' }" />

      <!-- Rendered items -->
      <div
        v-for="(item, index) in visibleItems"
        :key="getItemKey(item, visibleStartIndex + index)"
        :style="{ height: itemHeight + 'px' }"
        class="virtual-item"
      >
        <slot :item="item" :index="visibleStartIndex + index" />
      </div>

      <!-- Virtual spacer for items after visible range -->
      <div :style="{ height: endOffset + 'px' }" />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'

const props = defineProps({
  items: {
    type: Array,
    required: true
  },
  itemHeight: {
    type: Number,
    default: 60
  },
  containerHeight: {
    type: Number,
    default: 400
  },
  buffer: {
    type: Number,
    default: 5
  },
  keyField: {
    type: String,
    default: 'id'
  }
})

const scrollContainer = ref(null)
const scrollTop = ref(0)

// Calculate visible range
const visibleCount = computed(() => Math.ceil(props.containerHeight / props.itemHeight))

const visibleStartIndex = computed(() => {
  const startIndex = Math.floor(scrollTop.value / props.itemHeight)
  return Math.max(0, startIndex - props.buffer)
})

const visibleEndIndex = computed(() => {
  const endIndex = visibleStartIndex.value + visibleCount.value + (props.buffer * 2)
  return Math.min(props.items.length - 1, endIndex)
})

const visibleItems = computed(() => {
  return props.items.slice(visibleStartIndex.value, visibleEndIndex.value + 1)
})

const startOffset = computed(() => visibleStartIndex.value * props.itemHeight)
const endOffset = computed(() => (props.items.length - visibleEndIndex.value - 1) * props.itemHeight)

const handleScroll = () => {
  if (scrollContainer.value) {
    scrollTop.value = scrollContainer.value.scrollTop
  }
}

const getItemKey = (item, index) => {
  return item[props.keyField] || index
}

// Scroll to specific item
const scrollToItem = (index) => {
  if (scrollContainer.value) {
    const targetScrollTop = index * props.itemHeight
    scrollContainer.value.scrollTop = targetScrollTop
  }
}

// Expose methods
defineExpose({
  scrollToItem,
  scrollToTop: () => scrollToItem(0),
  scrollToBottom: () => scrollToItem(props.items.length - 1)
})

onMounted(() => {
  nextTick(() => {
    if (scrollContainer.value) {
      scrollContainer.value.addEventListener('scroll', handleScroll, { passive: true })
    }
  })
})

onUnmounted(() => {
  if (scrollContainer.value) {
    scrollContainer.value.removeEventListener('scroll', handleScroll)
  }
})
</script>

<style scoped>
.virtual-scroll-container {
  position: relative;
  overflow: hidden;
}

.scroll-container {
  position: relative;
  overflow-y: auto;
  overflow-x: hidden;
}

.virtual-item {
  box-sizing: border-box;
  display: flex;
  align-items: center;
}

/* Scrollbar styling */
.scroll-container::-webkit-scrollbar {
  width: 8px;
}

.scroll-container::-webkit-scrollbar-track {
  background: var(--bg-f1f1f1);
  border-radius: var(--radius-card);
}

.scroll-container::-webkit-scrollbar-thumb {
  background: var(--bg-c1c1c1);
  border-radius: var(--radius-card);
}

.scroll-container::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>


