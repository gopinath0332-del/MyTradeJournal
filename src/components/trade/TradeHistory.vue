<template>
  <div class="trade-history">
    <h2>Trade History</h2>

    <!-- Tabs Component -->
    <TradeTabs
      v-model:active-tab="activeTab"
      :open-count="openTrades.length"
      :closed-count="closedTrades.length"
    />

    <!-- Filters Component -->
    <TradeFilters
      v-model:filters="filters"
      :unique-symbols="uniqueSymbols"
      :hide-date-filter="activeTab === 'open'"
      :hide-profitability-filter="activeTab === 'open'"
    />

    <!-- Results Summary Component -->
    <TradeResultsSummary
      :trades="currentTabTrades"
      :active-tab="activeTab"
      :is-live-data-loading="isLiveDataLoading"
      :last-updated="lastUpdated"
    />

    <!-- Desktop Table Component -->
    <TradeTable
      :trades="currentTabTrades"
      :sort-key="sortKey"
      :sort-order="sortDir"
      :is-loading="isAnyLoading"
      :loading-message="loadingMessage"
      :active-tab="activeTab"
      @sort="sortBy"
      @view="viewTradeDetails"
      @edit="handleEdit"
      @delete="deleteTrade"
    />

    <!-- Mobile Cards Component -->
    <TradeCards
      :trades="currentTabTrades"
      :sort-key="sortKey"
      :sort-order="sortDir"
      :is-loading="isAnyLoading"
      :loading-message="loadingMessage"
      :active-tab="activeTab"
      @sort="sortBy"
      @toggle-sort="toggleSortOrder"
      @view="viewTradeDetails"
      @edit="handleEdit"
      @delete="deleteTrade"
    />

    <!-- Trade Details Modal Component -->
    <TradeDetailsModal
      :trade="selectedTrade"
      @close="selectedTrade = null"
    />

    <!-- Live Status Footer -->
    <div v-if="activeTab === 'open' && activeProfile?.settings?.fetchLiveData" class="history-footer">
      <div class="live-status-footer">
        <span v-if="isLiveDataLoading" class="loading-text">Fetching live prices...</span>
        <span v-else-if="lastUpdated" class="updated-text">Live prices updated at {{ formatTime(lastUpdated) }}</span>
        <span v-else class="error-text">Failed to fetch live prices</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, inject, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { tradeService } from '../../firebase/tradeService'
import { logger } from '@/utils/logger'
import { formatToISODate } from '@/utils/dateUtils'
import { useLiveDataStore } from '@/stores'
import { storeToRefs } from 'pinia'
import { useProfiles } from '@/composables/useProfiles'
import TradeTabs from './TradeHistory/TradeTabs.vue'
import TradeFilters from './TradeHistory/TradeFilters.vue'
import TradeResultsSummary from './TradeHistory/TradeResultsSummary.vue'
import TradeTable from './TradeHistory/TradeTable.vue'
import TradeCards from './TradeHistory/TradeCards.vue'
import TradeDetailsModal from './TradeHistory/TradeDetailsModal.vue'
import { daysSince } from './TradeHistory/tradeHistoryUtils'

// Loading states
const isLoadingTrades = ref(false)
const isDeletingTrade = ref(false)

// Get the shared functions from App.vue
const startEditingTrade = inject('startEditingTrade')
const showToast = inject('showToast')
const refreshDashboard = inject('refreshDashboard')

// Fallback if showToast is not provided
const displayToast = (type, title, message) => {
  if (showToast) {
    showToast(type, title, message)
  } else {
    logger.info(`${type}: ${title} - ${message}`, 'TradeHistory')
  }
}

const selectedTrade = ref(null)
const trades = ref([])          // Filtered trades (for closed tab)
const allOpenTrades = ref([])   // All open trades regardless of date
const uniqueSymbols = ref([])
const sortKey = ref('entryDate')
const sortDir = ref('desc')
const activeTab = ref('open') // Default to open trades
const route = useRoute()
const isValidRouteDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
const routeDate = typeof route.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(route.query.date)
  ? route.query.date
  : ''
const routeStartDate = routeDate || (isValidRouteDate(route.query.startDate) ? route.query.startDate : '')
const routeEndDate = routeDate || (isValidRouteDate(route.query.endDate) ? route.query.endDate : '')
const routeProfileId = typeof route.query.profileId === 'string' ? route.query.profileId : undefined
const routeStrategy = typeof route.query.strategy === 'string' && route.query.strategy !== 'all'
  ? route.query.strategy
  : undefined
const routeOutcome = route.query.outcome === 'profit' || route.query.outcome === 'loss' || route.query.outcome === 'breakeven'
  ? route.query.outcome
  : undefined

const filters = ref({
  dateRange: routeStartDate && routeEndDate ? 'custom' : 'all',
  startDate: routeStartDate,
  endDate: routeEndDate,
  symbol: typeof route.query.symbol === 'string' ? route.query.symbol : 'all',
  type: route.query.type === 'BUY' || route.query.type === 'SELL' ? route.query.type : 'all',
  profitability: route.query.profitability === 'profit' || route.query.profitability === 'loss'
    ? route.query.profitability
    : 'all'
})

const { activeProfile } = useProfiles()
const liveDataStore = useLiveDataStore()
const { prices, isLoading: isLiveDataLoading, lastUpdated } = storeToRefs(liveDataStore)

const isAnyLoading = computed(() => {
  if (isLoadingTrades.value) return true
  // Only block for live data if we are in the open trades tab and live data is enabled
  if (activeTab.value === 'open' && activeProfile.value?.settings?.fetchLiveData) {
    return isLiveDataLoading.value
  }
  return false
})

const loadingMessage = computed(() => {
  if (isLoadingTrades.value) return 'Loading trades...'
  if (isLiveDataLoading.value) return 'Fetching live prices...'
  return 'Loading...'
})

const formatTime = (isoString) => {
  if (!isoString) return ''
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

// Load trades with current filters
const loadTrades = async() => {
  isLoadingTrades.value = true
  try {
    // Build filter object for API call (date-filtered, for closed trades)
    const filterParams = {
      dateRange: filters.value.dateRange,
      startDate: filters.value.startDate,
      endDate: /^\d{4}-\d{2}-\d{2}$/.test(filters.value.endDate)
        ? `${filters.value.endDate}T23:59:59.999Z`
        : filters.value.endDate,
      symbol: filters.value.symbol,
      type: filters.value.type,
      profitability: filters.value.profitability,
      profileId: routeProfileId,
      strategy: routeStrategy,
      outcome: routeOutcome
    }

    // Always load ALL trades without date filter for open trades display
    const openParams = {
      dateRange: 'all',
      startDate: '',
      endDate: '',
      symbol: filters.value.symbol,
      type: filters.value.type,
      profitability: 'all', // open trades don't have pnl, profitability filter not relevant
      profileId: routeProfileId,
      strategy: routeStrategy
    }

    const [filteredTrades, allTrades] = await Promise.all([
      tradeService.getFilteredTrades(filterParams),
      tradeService.getFilteredTrades(openParams)
    ])

    trades.value = filteredTrades
    // Extract open trades from all trades (no date restriction)
    allOpenTrades.value = allTrades.filter(
      trade => !trade.exitPrice || trade.exitPrice === null || trade.exitPrice === 0
    )
  } catch (error) {
    logger.error('Error loading trades', 'TradeHistory', error)
    trades.value = []
    allOpenTrades.value = []

    // Show more helpful error messages
    const errorMessage = error instanceof Error ? error.message : String(error)
    if (errorMessage.includes('authenticated')) {
      displayToast('error', 'Authentication Required', 'Please sign in with Google to view your trades.')
    } else if (errorMessage.includes('permission')) {
      displayToast('error', 'Permission Error', 'Database access denied. Please check Firestore rules.')
    } else {
      displayToast('error', 'Error', 'Failed to load trades. Please try again.')
    }
  } finally {
    isLoadingTrades.value = false
  }
}

// Load unique symbols for filter dropdown
const loadUniqueSymbols = async() => {
  try {
    uniqueSymbols.value = await tradeService.getUniqueSymbols()
  } catch (error) {
    logger.error('Error loading unique symbols', 'TradeHistory', error)
    uniqueSymbols.value = []
    // Symbols are not critical, so just log the error
  }
}

// Watch for filter changes and reload data
watch(filters, () => {
  loadTrades()
}, { deep: true })

// Initialize data on component mount
onMounted(async() => {
  await Promise.all([
    loadTrades(),
    loadUniqueSymbols(),
    liveDataStore.refreshPrices()
  ])
})

// Function to edit a trade
const handleEdit = (trade) => {
  // Format dates for the form inputs
  const formattedTrade = {
    ...trade,
    entryDate: formatToISODate(trade.entryDate) || '',
    exitDate: formatToISODate(trade.exitDate) || ''
  }
  startEditingTrade(formattedTrade)
}

// Sorting functions
const sortBy = (key) => {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortDir.value = 'asc'
  }
}

const toggleSortOrder = () => {
  sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
}

// Derived columns sort by their source field; weight follows capital since the total is shared
const sortValue = (t) => {
  if (sortKey.value === 'daysHeld') return daysSince(t.entryDate, t.exitDate)
  if (sortKey.value === 'weight') return t.capitalUsed || 0
  return t[sortKey.value]
}

// Open trades: always show all, regardless of date filter
const openTrades = computed(() => {
  const isLiveDataEnabled = activeProfile.value?.settings?.fetchLiveData

  const mapped = allOpenTrades.value.map(trade => {
    // If live data is enabled and we have a price for this symbol
    if (isLiveDataEnabled && prices.value[trade.symbol]) {
      const livePrice = prices.value[trade.symbol].price
      const multiplier = trade.type === 'SELL' ? -1 : 1
      const quantity = trade.lots || trade.quantity || 0
      const lotMultiplier = trade.lotMultiplier || 1

      const pnlAmount = (livePrice - trade.entryPrice) * quantity * lotMultiplier * multiplier
      const pnlPercentage = ((livePrice - trade.entryPrice) / trade.entryPrice) * 100 * multiplier

      return {
        ...trade,
        exitPrice: livePrice,
        pnlAmount,
        pnlPercentage,
        isLive: true
      }
    }
    return trade
  })

  const sorted = [...mapped]
  sorted.sort((a, b) => {
    let aVal = sortValue(a)
    let bVal = sortValue(b)
    if (sortKey.value.includes('Date')) {
      aVal = new Date(aVal)
      bVal = new Date(bVal)
    }
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return sortDir.value === 'asc' ? aVal - bVal : bVal - aVal
    }
    return sortDir.value === 'asc' ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1)
  })
  return sorted
})

// Closed trades: respect the date filter
const closedTrades = computed(() => {
  return sortedTrades.value.filter(trade => trade.exitPrice && trade.exitPrice !== null && trade.exitPrice !== 0)
})

// Current tab trades based on active tab
const currentTabTrades = computed(() => {
  return activeTab.value === 'open' ? openTrades.value : closedTrades.value
})

// Sort trades (filtering is now done server-side)
const sortedTrades = computed(() => {
  const sorted = [...trades.value]

  // Sort trades
  sorted.sort((a, b) => {
    let aVal = sortValue(a)
    let bVal = sortValue(b)

    // Handle date comparison
    if (sortKey.value.includes('Date')) {
      aVal = new Date(aVal)
      bVal = new Date(bVal)
    }

    // Handle numeric comparison
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return sortDir.value === 'asc' ? aVal - bVal : bVal - aVal
    }

    // Handle string comparison
    if (sortDir.value === 'asc') {
      return aVal > bVal ? 1 : -1
    } else {
      return aVal < bVal ? 1 : -1
    }
  })

  return sorted
})

// View trade details
const viewTradeDetails = (trade) => {
  selectedTrade.value = trade
}

// Delete trade
const deleteTrade = async(trade) => {
  if (confirm('Are you sure you want to delete this trade?')) {
    isDeletingTrade.value = true
    try {
      await tradeService.deleteTrade(trade.id)

      // Reload filtered data instead of client-side filtering
      await loadTrades()

      // Also reload unique symbols in case this was the only trade for that symbol
      await loadUniqueSymbols()

      // Refresh dashboard data
      refreshDashboard()

      displayToast('success', 'Trade Deleted', `Successfully deleted trade for ${trade.symbol}`)
    } catch (error) {
      logger.error('Error deleting trade', 'TradeHistory', error)
      displayToast('error', 'Error', 'Failed to delete trade. Please try again.')
    } finally {
      isDeletingTrade.value = false
    }
  }
}
</script>

<style scoped>
.trade-history {
  padding: 1rem;
}

.history-footer {
  margin-top: 1.5rem;
  display: flex;
  justify-content: flex-end;
}

.live-status-footer {
  font-size: 0.85rem;
  color: #64748b;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.loading-text { color: #3b82f6; }
.updated-text { color: #10b981; }
.error-text { color: #ef4444; }

@media (min-width: 768px) {
  .trade-history {
    padding: 20px;
  }
}
</style>
