<!-- TradeForm.vue - Modular component with sub-components -->
<template>
  <div class="trade-form" :class="{ 'form-submitting': isSubmitting }">
    <header class="page-header">
      <div class="page-title">
        <h1>{{ trade.id ? 'Edit trade' : 'Log trade' }}</h1>
        <p>{{ trade.id ? 'Change any field; P&L updates as you type.' : 'Fill in what you know. P&L updates as you type.' }}</p>
      </div>
      <button
        v-if="!trade.id"
        type="button"
        class="btn-secondary"
        @click="importModal.open()"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        ><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
        Import from Kite
      </button>
    </header>

    <!-- Order Import Modal -->
    <OrderImportModal ref="importModal" />

    <!-- Loading overlay for form submission -->
    <div v-if="isSubmitting" class="form-loading-overlay">
      <LoadingSpinner message="Saving trade..." size="medium" />
    </div>

    <form class="form-layout" @submit.prevent="handleSubmit">
      <div class="form-main">
        <section class="form-card" aria-labelledby="sec-instrument">
          <h2 id="sec-instrument">
            Instrument
          </h2>
          <TradeBasicInfo v-model="trade" />
        </section>

        <section class="form-card" aria-labelledby="sec-price">
          <h2 id="sec-price">
            Dates, price &amp; size
          </h2>
          <TradeDates v-model="trade" />
          <TradePricing v-model="trade" @calculate-pnl="calculatePnL" />
        </section>

        <!-- Charges and manual P&L override -->
        <TradeSummary
          class="form-card"
          :pnl="pnl"
          :capital-used="trade.capitalUsed"
          :funding-charge="trade.fundingCharge"
          :trading-charge="trade.tradingCharge"
          @update-pnl="updatePnLFromAmount"
          @update-charges="updateCharges"
        />

        <!-- Failure Mode Analysis (show only for losing trades with exit date) -->
        <FailureModeSelector
          v-if="trade.exitDate && pnl.amount < 0"
          v-model="trade.failureModes"
          :initial-notes="trade.failureNotes"
          :initial-confidence="trade.failureConfidence"
          @update:notes="trade.failureNotes = $event"
          @update:confidence="trade.failureConfidence = $event"
        />

        <section class="form-card" aria-labelledby="sec-review">
          <h2 id="sec-review">
            Review
          </h2>
          <TradeMetadata
            v-model="trade"
            @screenshot-upload="handleScreenshotUpload"
          />
        </section>
      </div>

      <!-- Live summary beside the form (below it on phones) -->
      <aside class="form-aside" aria-labelledby="live-summary">
        <h2 id="live-summary">
          Summary
        </h2>
        <div class="hero" :class="pnlClass(pnl.amount)">
          <span class="hero-label">{{ trade.exitDate || trade.exitPrice ? 'Net P&L after charges' : 'Open: P&L at entry price' }}</span>
          <span class="hero-value num" aria-live="polite">
            <span aria-hidden="true">{{ pnlArrow(pnl.amount) }}</span> {{ formatSignedINR(pnl.amount) }}
          </span>
          <span class="hero-note num">{{ pnl.percentage > 0 ? '+' : '' }}{{ (pnl.percentage || 0).toFixed(2) }}% on capital</span>
        </div>
        <dl class="breakdown">
          <dt>Gross P&amp;L</dt>
          <dd class="num">{{ formatSignedINR(breakdown.gross) }}</dd>
          <dt>Capital used</dt>
          <dd class="num">{{ formatINR(Number(trade.capitalUsed) || 0) }}</dd>
          <template v-if="breakdown.interest">
            <dt>MTF interest</dt>
            <dd class="num pnl-neg">{{ formatSignedINR(-breakdown.interest) }}</dd>
          </template>
          <template v-if="breakdown.funding">
            <dt>Funding</dt>
            <dd class="num" :class="pnlClass(breakdown.funding)">{{ formatSignedINR(breakdown.funding) }}</dd>
          </template>
          <dt>Charges</dt>
          <dd class="num" :class="{ 'pnl-neg': breakdown.charges > 0 }">{{ formatSignedINR(-breakdown.charges) }}</dd>
        </dl>

        <!-- Form Actions -->
        <TradeActions
          :is-submitting="isSubmitting"
          :is-edit-mode="!!trade.id"
          :show-cancel="!!trade.id"
          @cancel="handleCancel"
        />
      </aside>
    </form>
  </div>
</template>

<script setup>
import { ref, computed, inject, watch, onMounted, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { tradeService } from '../../firebase/tradeService'
import { logger } from '../../utils/logger'
import { useProfiles } from '@/composables/useProfiles'
import { STRATEGIES } from '@/constants/strategies'
import { calcPnL, localToday } from '@/utils/tradeCalc'
import { formatINR, formatSignedINR, pnlClass, pnlArrow } from '@/utils/money'

// Import sub-components
import TradeBasicInfo from './forms/TradeBasicInfo.vue'
import TradeDates from './forms/TradeDates.vue'
import TradePricing from './forms/TradePricing.vue'
import TradeSummary from './forms/TradeSummary.vue'
import TradeMetadata from './forms/TradeMetadata.vue'
import TradeActions from './forms/TradeActions.vue'
import LoadingSpinner from '../ui/LoadingSpinner.vue'
import FailureModeSelector from './FailureModeSelector.vue'
import OrderImportModal from './OrderImportModal.vue'

// Refs
const importModal = ref(null)

// Router setup
const router = useRouter()
const route = useRoute()

// Loading state
const isSubmitting = ref(false)

// Injected dependencies
const editingTrade = inject('editingTrade')
const refreshDashboard = inject('refreshDashboard')
// App-wide toast: it stays visible after we navigate away
const showToast = inject('showToast')

// Profile-based trade counter
const { activeProfile, updateProfile } = useProfiles()

// Decrement trade counter for profiles that have it enabled.
// Only decrements if the counter has been explicitly set (e.g. via Reset button).
// If tradeCounter is undefined/null (never initialized), decrement is skipped.
const decrementTradeCounter = async() => {
  const profile = activeProfile.value
  // Check explicit flag only — no legacy name fallback
  const isCounterEnabled = profile?.settings?.showTradeCounter === true
  if (!profile?.id || !isCounterEnabled) return

  const max = profile.settings?.tradeCounterMax || 100
  // If tradeCounter was never explicitly set, treat it as maxTrades (matches what the UI displays)
  const current = profile.settings?.tradeCounter ?? max
  const newCount = Math.max(0, current - 1)

  try {
    await updateProfile(profile.id, {
      settings: {
        ...profile.settings,
        tradeCounter: newCount,
        tradeCounterMax: max
      }
    })
  } catch (err) {
    logger.error('Error decrementing trade counter', err)
  }
}

// P&L calculation state
const isPnlManuallyEdited = ref(false)
const lastCalculatedPnl = ref(0)

// Trade data
const trade = ref({
  tradeId: crypto.randomUUID(),
  symbol: '',
  contract: '',
  type: '',
  entryPrice: null,
  exitPrice: null,
  entryDate: localToday(), // Set today as default
  exitDate: '',
  lots: 2,
  lotMultiplier: 1,
  daysHeld: 0,
  capitalUsed: null,
  fundingCharge: null,
  tradingCharge: null,
  strategy: '',
  notes: '',
  remarks: '',
  confidence: 3,
  failureConfidence: 3
})

// P&L calculation
const pnl = ref({
  amount: 0,
  percentage: 0
})

// P&L calculations
const calculatePnL = () => {
  if (isPnlManuallyEdited.value) {
    updateReturnFromPnL()
    return
  }

  if (trade.value.entryPrice && trade.value.lots && trade.value.capitalUsed) {
    pnl.value.amount = calcPnL(trade.value).amount
    lastCalculatedPnl.value = pnl.value.amount
    updateReturnFromPnL()
  } else if (!editingTrade.value?.pnlAmount) {
    pnl.value.amount = 0
    pnl.value.percentage = 0
    lastCalculatedPnl.value = 0
  }
}

// Net P&L split back into its parts for the summary panel
const breakdown = computed(() => {
  const num = (v) => Number(v) || 0
  const charges = num(trade.value.tradingCharge)
  const funding = num(trade.value.fundingCharge)
  const interest = trade.value.fundingType === 'MTF' ? num(trade.value.interestPaid) : 0
  return { charges, funding, interest, gross: num(pnl.value.amount) + charges + interest - funding }
})

// Sidebar "Import from Kite" links here with ?import=kite
const openImportFromQuery = async() => {
  if (route.query.import !== 'kite' || trade.value.id) return
  await nextTick()
  importModal.value?.open()
  router.replace({ query: { ...route.query, import: undefined } })
}
watch(() => route.query.import, openImportFromQuery)

const updateReturnFromPnL = () => {
  const pnlAmount = parseFloat((pnl.value.amount || 0).toString())
  const capitalUsed = parseFloat((trade.value.capitalUsed || 0).toString())

  if (capitalUsed && !isNaN(pnlAmount)) {
    pnl.value.percentage = (pnlAmount / capitalUsed) * 100
  } else {
    pnl.value.percentage = 0
  }
}

const updatePnLFromAmount = (newPnL) => {
  pnl.value = newPnL
  // If the user manually changed the amount, mark it so it's not overwritten
  if (Math.abs(newPnL.amount - lastCalculatedPnl.value) > 0.00001) {
    isPnlManuallyEdited.value = true
  }
}

const updateCharges = ({ field, value }) => {
  trade.value[field] = value
  calculatePnL()
}

// File upload handler
const handleScreenshotUpload = (files) => {
  // Handle screenshot upload logic here
  logger.info('Screenshots uploaded:', files)
}

// Helper to ensure numeric fields are actually numbers before saving
const cleanNumericFields = (data) => {
  const cleanedData = { ...data }
  const numericFields = [
    'entryPrice',
    'exitPrice',
    'lots',
    'lotMultiplier',
    'capitalUsed',
    'fundingCharge',
    'tradingCharge',
    'pnlAmount',
    'pnlPercentage'
  ]

  numericFields.forEach((field) => {
    if (cleanedData[field] !== undefined && cleanedData[field] !== null && cleanedData[field] !== '') {
      cleanedData[field] = parseFloat(cleanedData[field].toString())
    } else if (cleanedData[field] === '') {
      cleanedData[field] = null
    }
  })

  // Clean partial exits
  if (cleanedData.partialExits && Array.isArray(cleanedData.partialExits)) {
    cleanedData.partialExits = cleanedData.partialExits.map((exit) => ({
      ...exit,
      price: exit.price !== '' ? parseFloat((exit.price || 0).toString()) : null,
      lots: exit.lots !== '' ? parseFloat((exit.lots || 0).toString()) : null
    }))
  }

  return cleanedData
}

// Helper function to trim string fields
const trimTradeData = (data) => {
  const trimmedData = { ...data }

  // List of string fields that should be trimmed
  const stringFields = [
    'symbol',
    'contract',
    'notes',
    'remarks',
    'lessonsLearned'
  ]

  stringFields.forEach((field) => {
    if (typeof trimmedData[field] === 'string') {
      trimmedData[field] = trimmedData[field].trim()
    }
  })

  return trimmedData
}

// Form submission
const handleSubmit = async() => {
  isSubmitting.value = true
  try {
    const tradeData = cleanNumericFields(trimTradeData({
      ...trade.value,
      pnlAmount: pnl.value.amount,
      pnlPercentage: pnl.value.percentage,
      status: trade.value.exitDate ? 'CLOSED' : 'OPEN'
    }))

    // Clear leftover MTF fields when the trade isn't MTF (null, because updateDoc keeps missing fields)
    if (tradeData.fundingType !== 'MTF') {
      tradeData.mtfLeverage = null
      tradeData.investedAmount = null
      tradeData.borrowedAmount = null
      tradeData.interestPaid = null
    }

    if (trade.value.id) {
      await tradeService.updateTrade(trade.value.id, tradeData)
      showToast(
        'success',
        'Trade Updated',
        `Successfully updated trade for ${trade.value.symbol}`
      )
    } else {
      await tradeService.addTrade(tradeData)
      await decrementTradeCounter()
      showToast(
        'success',
        'Trade Added',
        `Successfully added new trade for ${trade.value.symbol}`
      )
    }

    refreshDashboard()

    if (editingTrade) {
      editingTrade.value = null
    }

    router.push({ name: 'TradeHistory' })
    resetForm()
  } catch (error) {
    logger.error(
      'Error saving trade:',
      error instanceof Error ? error.message : String(error)
    )
    showToast('error', 'Error', 'Failed to save trade. Please try again.')
  } finally {
    isSubmitting.value = false
  }
}

// Form cancellation
const handleCancel = () => {
  if (editingTrade) {
    editingTrade.value = null
  }
  resetForm()
  router.push({ name: 'TradeHistory' })
}

// Form reset
const resetForm = () => {
  const today = localToday()

  trade.value = {
    tradeId: crypto.randomUUID(),
    symbol: '',
    contract: '',
    type: '',
    entryPrice: null,
    exitPrice: null,
    entryDate: today, // Set today as default entry date
    exitDate: '',
    lots: 2,
    lotMultiplier: 1,
    daysHeld: 0,
    capitalUsed: null,
    fundingCharge: null,
    tradingCharge: null,
    strategy: STRATEGIES[0], // Default to first strategy from constants
    notes: '',
    remarks: '',
    confidence: 3,
    executionQuality: 3,
    lessonsLearned: '',
    partialExits: [], // Array of { date, price, lots }
    failureModes: [],
    failureNotes: '',
    failureConfidence: 3
  }

  pnl.value = {
    amount: 0,
    percentage: 0
  }
  isPnlManuallyEdited.value = false
  lastCalculatedPnl.value = 0
}

watch(editingTrade, (newTrade) => {
  if (newTrade) {
    trade.value = { ...newTrade }
    isPnlManuallyEdited.value = false
  }
})

// Auto-calculate capital used based on profile settings
watch(
  [
    () => trade.value.entryPrice,
    () => trade.value.lots,
    () => trade.value.lotMultiplier
  ],
  () => {
    if (activeProfile.value?.settings?.autoCalculateCapital) {
      const ep = parseFloat(trade.value.entryPrice || 0)
      const l = parseFloat(trade.value.lots || 0)
      const lm = parseFloat(trade.value.lotMultiplier || 1)

      if (!isNaN(ep) && !isNaN(l) && !isNaN(lm)) {
        trade.value.capitalUsed = (ep * l * lm).toFixed(2)
        calculatePnL()
      }
    }
  }
)

// Log trade (/trade) is always a new, blank trade. A trade left half-edited (user navigated
// away from /trade/edit/:id without saving or cancelling) must not reappear here.
const startNewTrade = () => {
  if (editingTrade) editingTrade.value = null
  resetForm()
}

watch(
  () => route.name,
  (newRouteName) => {
    if (newRouteName === 'LogTrade') startNewTrade()
  }
)

// Component lifecycle
onMounted(async() => {
  // Check if we're editing a trade via route parameter
  if (route.name === 'EditTrade' && route.params.id) {
    try {
      // Load trade by ID from route parameter
      const tradeId = route.params.id
      const tradeData = await tradeService.getTradeById(tradeId)
      if (tradeData) {
        trade.value = { ...tradeData }
        pnl.value.amount = tradeData.pnlAmount || 0
        pnl.value.percentage = tradeData.pnlPercentage || 0
        calculatePnL()
      }
    } catch (error) {
      logger.error(
        'Error loading trade for editing:',
        error instanceof Error ? error.message : String(error)
      )
      showToast('error', 'Error', 'Failed to load trade for editing.')
    }
  } else if (route.name !== 'LogTrade' && editingTrade.value) {
    // Handle editing via injection (legacy)
    trade.value = { ...editingTrade.value }
    pnl.value.amount = editingTrade.value.pnlAmount || 0
    pnl.value.percentage = editingTrade.value.pnlPercentage || 0
    calculatePnL()
  } else {
    // For new trades, ensure we have today's date
    startNewTrade()
    openImportFromQuery()
  }
})
</script>

<style scoped>
.trade-form {
  max-width: 1200px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  align-items: flex-start;
}

.form-main {
  flex: 2 1 520px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-card {
  box-sizing: border-box;
  padding: 20px;
  border-radius: var(--radius-card);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.form-card > h2 {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 600;
}

.form-aside {
  flex: 1 1 300px;
  min-width: 0;
  box-sizing: border-box;
  padding: 20px;
  border-radius: var(--radius-card);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

@media (min-width: 900px) {
  .form-aside {
    position: sticky;
    top: 24px;
  }
}

.form-aside h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.hero {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  border-radius: 12px;
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
}

.hero.pnl-pos {
  background: var(--color-profit-soft);
  border-color: color-mix(in srgb, var(--color-profit) 45%, transparent);
}

.hero.pnl-neg {
  background: var(--color-loss-soft);
  border-color: color-mix(in srgb, var(--color-loss) 45%, transparent);
}

.hero-label,
.hero-note {
  font-size: 12px;
  color: var(--color-text-muted);
}

.hero-value {
  font-size: 28px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.breakdown {
  margin: 0;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px 12px;
  font-size: 14px;
}

.breakdown dt {
  color: var(--color-text-muted);
}

.breakdown dd {
  margin: 0;
  text-align: right;
}

/* Loading overlay */
.form-loading-overlay {
  position: absolute;
  inset: 0;
  background-color: color-mix(in srgb, var(--color-bg) 80%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.form-submitting {
  position: relative;
  pointer-events: none;
}

.form-submitting .form-loading-overlay {
  pointer-events: all;
}
</style>
