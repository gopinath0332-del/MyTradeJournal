<template>
  <div v-if="isOpen" class="modal-overlay" @click.self="close">
    <div
      class="modal-content"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
    >
      <div class="modal-header">
        <div>
          <h3 id="import-title">Import from Kite</h3>
          <p class="step-label">
            {{ parsedTrades.length ? 'Step 2 of 2 · Check trades and pick strategies' : 'Step 1 of 2 · Choose your Zerodha orders CSV' }}
          </p>
        </div>
        <button class="close-btn" aria-label="Close" @click="close">&times;</button>
      </div>

      <div class="modal-body">
        <!-- File Selector -->
        <div v-if="!parsedTrades.length" class="upload-section">
          <label class="upload-box">
            <input
              ref="fileInput"
              class="upload-input"
              type="file"
              accept=".csv"
              @change="handleFileSelect"
            >
            <p>Click to select Zerodha orders CSV file</p>
          </label>
        </div>

        <!-- Preview List -->
        <div v-else class="preview-section">
          <div class="import-summary">
            <div class="summary-card">
              <span class="label">Total Trades</span>
              <span class="value">{{ parsedTrades.length }}</span>
            </div>
            <div class="summary-card">
              <span class="label">Buy Orders</span>
              <span class="value">{{ stats.buyCount }}</span>
            </div>
            <div class="summary-card">
              <span class="label">Sell Orders</span>
              <span class="value">{{ stats.sellCount }}</span>
            </div>
            <div class="summary-card primary">
              <span class="label">Total Capital Invested</span>
              <span class="value">{{ formatCurrency(stats.totalCapital, currencySymbol) }}</span>
            </div>
          </div>

          <!-- Global Settings -->
          <div class="global-settings">
            <div class="form-group">
              <label for="global-strategy">Strategy for all trades</label>
              <select id="global-strategy" v-model="defaultStrategy" @change="applyStrategyToAll">
                <option value="" disabled>Pick a strategy</option>
                <option v-for="s in STRATEGIES" :key="s" :value="s">{{ s }}</option>
              </select>
            </div>
            <div class="form-group">
              <label for="global-funding">Set Funding Type for All Trades</label>
              <select id="global-funding" v-model="defaultFundingType" @change="applyFundingTypeToAll">
                <option value="CASH">Cash</option>
                <option value="MTF">MTF (Margin Trade Funding)</option>
                <option value="MARGIN">Margin</option>
                <option value="MARGIN_PLUS">Margin+</option>
              </select>
            </div>
          </div>

          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Instrument</th>
                  <th>Type</th>
                  <th>Qty</th>
                  <th>Entry Price</th>
                  <th>Exit Price</th>
                  <th>Capital</th>
                  <th>Strategy</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(trade, index) in parsedTrades" :key="index">
                  <td>
                    <div class="symbol-info">
                      <div class="symbol-header">
                        <strong>{{ trade.symbol }}</strong>
                        <span v-if="trade.isClosure" class="closure-badge">{{ trade.isPartial ? 'PARTIAL EXIT' : 'CLOSURE' }}</span>
                      </div>
                      <span class="trade-date">{{ trade.entryDate }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="type-badge" :class="trade.type.toLowerCase()">
                      {{ trade.type }}
                    </span>
                  </td>
                  <td>{{ trade.lots }}</td>
                  <td>{{ currencySymbol }}{{ trade.entryPrice }}</td>
                  <td>{{ (trade.exitPrice || trade.partialSellPrice) ? currencySymbol + (trade.exitPrice || trade.partialSellPrice) : '-' }}</td>
                  <td>{{ formatCurrency(trade.capitalUsed, currencySymbol) }}</td>
                  <td>
                    <select
                      v-model="trade.strategy"
                      class="row-strategy"
                      :class="{ missing: !trade.strategy }"
                      :aria-label="`Strategy for ${trade.symbol}`"
                    >
                      <option value="" disabled>Pick…</option>
                      <option v-for="s in STRATEGIES" :key="s" :value="s">{{ s }}</option>
                    </select>
                  </td>
                  <td>
                    <div class="row-actions">
                      <button class="btn-edit" @click="editTrade(trade, index)">Edit</button>
                      <button class="btn-remove" @click="removeTrade(index)">&times;</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <p v-if="missingStrategyCount" class="footer-hint" role="status">
          {{ missingStrategyCount }} trade{{ missingStrategyCount === 1 ? '' : 's' }} still need{{ missingStrategyCount === 1 ? 's' : '' }} a strategy
        </p>
        <button class="btn-secondary" @click="close">Cancel</button>
        <button v-if="parsedTrades.length" class="btn-secondary danger" @click="clear">Clear All</button>
        <button
          v-if="parsedTrades.length"
          class="btn-primary"
          :disabled="isSaving || missingStrategyCount > 0"
          @click="saveAllTrades"
        >
          {{ isSaving ? 'Saving...' : 'Save All Trades' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, inject } from 'vue'
import { useProfiles } from '@/composables/useProfiles'
import { formatCurrency } from '@/components/trade/TradeHistory/tradeHistoryUtils'
import { tradeService } from '../../firebase/tradeService'
import { logger } from '../../utils/logger'
import { loadMTFData, getLeverageBySymbol } from '@/utils/mtfLeverageData'
import { formatToISODate } from '@/utils/dateUtils'
import { STRATEGIES } from '@/constants/strategies'
import { calcPnL, isOpenTrade } from '@/utils/tradeCalc'
import { useEscapeKey } from '@/composables/useEscapeKey'

const isOpen = ref(false)
// Not while saving: closing mid-save would hide which rows are left
useEscapeKey(() => isOpen.value && !isSaving.value, () => close())
const isSaving = ref(false)
const parsedTrades = ref([])
const openPositions = ref([])
const existingTrades = ref([])
const skippedDuplicates = ref(0)
// No preselected strategy: every imported trade must get one on purpose before Save
const defaultStrategy = ref('')
const defaultFundingType = ref('CASH')
const { currencySymbol, activeProfile, updateProfile } = useProfiles()

const startEditingTrade = inject('startEditingTrade')
const showToast = inject('showToast')
const refreshDashboard = inject('refreshDashboard')


const stats = computed(() => {
  return parsedTrades.value.reduce((acc, trade) => {
    if (trade.type === 'BUY') acc.buyCount++
    if (trade.type === 'SELL') acc.sellCount++
    acc.totalCapital += (trade.entryPrice * trade.lots)
    return acc
  }, { buyCount: 0, sellCount: 0, totalCapital: 0 })
})

const missingStrategyCount = computed(() => parsedTrades.value.filter(t => !t.strategy).length)

const open = async() => {
  isOpen.value = true
  await Promise.all([
    fetchOpenPositions(),
    loadMTFData()
  ])
}

const fetchOpenPositions = async() => {
  try {
    existingTrades.value = await tradeService.getAllTrades()
    openPositions.value = existingTrades.value.filter(isOpenTrade)
  } catch (err) {
    logger.error('Failed to fetch open positions', 'OrderImport', err)
  }
}

const close = () => {
  isOpen.value = false
  if (!parsedTrades.value.length) {
    clear()
  }
}

const clear = () => {
  parsedTrades.value = []
}

const applyStrategyToAll = () => {
  parsedTrades.value.forEach(t => {
    // A closure keeps the strategy already saved on the trade it closes
    if (t.isClosure && t.strategy) return
    t.strategy = defaultStrategy.value
  })
}

const applyFundingTypeToAll = () => {
  parsedTrades.value.forEach(t => {
    t.fundingType = defaultFundingType.value
    updateTradeFunding(t)
  })
}

const normalizeDate = (dateStr) => {
  if (!dateStr) return ''

  // Extract date part (YYYY-MM-DD or DD-MM-YYYY) if time is present
  const datePart = dateStr.includes(' ') ? dateStr.split(' ')[0] : dateStr
  const formatted = formatToISODate(datePart)

  return formatted || dateStr
}

// Same P&L rule as the trade form; days held only once the trade is closed
const applyPnL = (trade) => {
  const pnl = calcPnL(trade)
  trade.pnlAmount = pnl.amount
  trade.pnlPercentage = pnl.percentage
  if (trade.status === 'CLOSED') {
    trade.daysHeld = calculateHoldingDays(trade.entryDate, trade.exitDate)
  }
}

// A re-imported CSV must not add the same trade twice
const isDuplicateTrade = (trade) => existingTrades.value.some(t =>
  t.symbol === trade.symbol &&
  t.entryDate === trade.entryDate &&
  Number(t.lots) === trade.lots &&
  Math.abs(Number(t.entryPrice) - trade.entryPrice) < 0.01
)

const calculateHoldingDays = (entryDate, exitDate) => {
  if (!entryDate || !exitDate) return 0
  const entry = new Date(entryDate)
  const exit = new Date(exitDate)
  const diffTime = Math.abs(exit - entry)
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

const handleFileSelect = (event) => {
  const input = event.target
  const file = input.files?.[0]
  if (!file) return

  input.value = ''
  const reader = new FileReader()
  reader.onload = (e) => {
    const text = e.target?.result
    if (typeof text !== 'string') {
      showToast('error', 'Import Failed', 'The selected file could not be read. Please try again.')
      return
    }
    processCSV(text)
  }
  reader.onerror = () => {
    showToast('error', 'Import Failed', 'The selected file could not be read. Please try again.')
  }
  reader.readAsText(file)
}

const processCSV = (text) => {
  const lines = text.split(/\r?\n/)
  if (lines.length < 2) {
    showToast('error', 'Import Failed', 'The selected CSV is empty or has no order rows.')
    return
  }

  const orders = []
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    // Use a simple comma split since Zerodha CSVs typically don't have commas in fields
    const cleanParts = line.split(',').map(p => p.replace(/^"|"$/g, '').trim())

    if (cleanParts.length < 6) continue

    const [time, type, instrument, , qtyStr, avgPriceStr, status] = cleanParts
    const qtyParts = qtyStr.split('/')
    const qty = parseFloat(qtyParts[qtyParts.length - 1]) || 0
    const avgPrice = parseFloat(avgPriceStr) || 0

    if (qty > 0 && status === 'COMPLETE') {
      orders.push({ time, type: type.toUpperCase(), symbol: instrument, qty, avgPrice })
    }
  }

  if (!orders.length) {
    showToast('error', 'No Orders Found', 'No completed orders were found in this CSV.')
    return
  }

  consolidateOrders(orders)
}

const consolidateOrders = (orders) => {
  const groups = {}
  orders.forEach(order => {
    if (!groups[order.symbol]) groups[order.symbol] = []
    groups[order.symbol].push(order)
  })

  const trades = []
  Object.keys(groups).forEach(symbol => {
    const symbolOrders = groups[symbol]
    const buys = symbolOrders.filter(o => o.type === 'BUY')
    const sells = symbolOrders.filter(o => o.type === 'SELL')

    const totalBuyQty = buys.reduce((sum, o) => sum + o.qty, 0)
    const totalSellQty = sells.reduce((sum, o) => sum + o.qty, 0)

    const avgBuyPrice = totalBuyQty > 0
      ? buys.reduce((sum, o) => sum + (o.avgPrice * o.qty), 0) / totalBuyQty
      : 0

    const avgSellPrice = totalSellQty > 0
      ? sells.reduce((sum, o) => sum + (o.avgPrice * o.qty), 0) / totalSellQty
      : 0

    if (totalBuyQty > 0 && totalSellQty === 0) {
      trades.push(createTradeObj(symbol, 'BUY', totalBuyQty, avgBuyPrice, null, buys[0].time))
    } else if (totalSellQty > 0 && totalBuyQty === 0) {
      const openMatch = openPositions.value.find(p => p.symbol === symbol)

      if (openMatch) {
        trades.push(createClosureObj(openMatch, avgSellPrice, totalSellQty, sells[0].time))
      }
      // If no openMatch is found, we don't add a standalone SELL trade
    } else if (totalBuyQty === totalSellQty) {
      trades.push(createTradeObj(symbol, 'BUY', totalBuyQty, avgBuyPrice, avgSellPrice, buys[0].time, sells[0].time))
    } else {
      if (totalBuyQty > 0) {
        trades.push(createTradeObj(symbol, 'BUY', totalBuyQty, avgBuyPrice, null, buys[0].time))
      }
      if (totalSellQty > 0) {
        const openMatch = openPositions.value.find(p => p.symbol === symbol)
        if (openMatch) {
          trades.push(createClosureObj(openMatch, avgSellPrice, totalSellQty, sells[0].time))
        }
        // If no openMatch, ignore standalone SELL trades in complex scenarios
      }
    }
  })

  const fresh = trades.filter(t => t && (t.isClosure || !isDuplicateTrade(t)))
  skippedDuplicates.value = trades.length - fresh.length
  if (skippedDuplicates.value) {
    showToast('info', 'Duplicates Skipped', `${skippedDuplicates.value} trade(s) already exist and were left out.`)
  }
  parsedTrades.value = fresh
}

// Sets MTF fields, then P&L, so interest is always counted
const calculateMTFDetails = (trade) => {
  if (trade.fundingType !== 'MTF') {
    delete trade.mtfLeverage
    delete trade.investedAmount
    delete trade.interestPaid
    applyPnL(trade)
    return
  }

  const leverage = getLeverageBySymbol(trade.symbol)
  if (leverage) {
    trade.mtfLeverage = leverage
    const investedAmount = trade.capitalUsed / leverage
    trade.investedAmount = parseFloat(investedAmount.toFixed(2))

    if (trade.status === 'CLOSED') {
      const daysHeld = calculateHoldingDays(trade.entryDate, trade.exitDate)
      const borrowedAmount = trade.capitalUsed - trade.investedAmount
      const dailyRate = 0.0004
      const interestPaid = borrowedAmount * dailyRate * daysHeld
      trade.interestPaid = parseFloat(interestPaid.toFixed(2))
    }
  }
  applyPnL(trade)
}

const createTradeObj = (symbol, type, lots, entryPrice, exitPrice, entryTime, exitTime) => {
  const capitalUsed = parseFloat((entryPrice * lots).toFixed(2))
  const fundingType = defaultFundingType.value
  const trade = {
    tradeId: crypto.randomUUID(),
    symbol,
    type,
    lots,
    lotMultiplier: 1,
    entryPrice: parseFloat(entryPrice.toFixed(4)),
    exitPrice: exitPrice ? parseFloat(exitPrice.toFixed(4)) : null,
    entryDate: normalizeDate(entryTime || new Date().toISOString()),
    exitDate: normalizeDate(exitTime || ''),
    capitalUsed,
    status: exitPrice ? 'CLOSED' : 'OPEN',
    strategy: defaultStrategy.value,
    fundingType,
    notes: 'Imported from Zerodha Kite',
    isNew: true
  }


  calculateMTFDetails(trade)

  return trade
}

// Applies a sell to an open trade: a partial exit if fewer lots are sold than are open, else a full close
const createClosureObj = (existingTrade, exitPrice, sellQty, exitTime) => {
  const exitDate = normalizeDate(exitTime || new Date().toISOString())
  const price = parseFloat(exitPrice.toFixed(4))
  const partialExits = existingTrade.partialExits || []
  const openLots = Number(existingTrade.lots) - partialExits.reduce((sum, e) => sum + (Number(e.lots) || 0), 0)

  if (sellQty < openLots) {
    if (partialExits.some(e => e.date === exitDate && Number(e.lots) === sellQty && Math.abs(Number(e.price) - price) < 0.01)) {
      return null // already imported
    }
    const trade = {
      ...existingTrade,
      partialExits: [...partialExits, { date: exitDate, price, lots: sellQty }],
      isClosure: true,
      isPartial: true,
      partialSellPrice: price,
      notes: `${existingTrade.notes || ''}\n[Imported partial exit of ${sellQty} from Zerodha]`
    }
    applyPnL(trade)
    return trade
  }

  const trade = {
    ...existingTrade,
    exitPrice: price,
    exitDate,
    status: 'CLOSED',
    isClosure: true,
    notes: `${existingTrade.notes || ''}\n[Imported exit from Zerodha]`
  }

  calculateMTFDetails(trade)

  return trade
}

const updateTradeFunding = (trade) => {
  calculateMTFDetails(trade)
}

const decrementTradeCounter = async() => {
  const profile = activeProfile.value
  const isCounterEnabled = profile?.settings?.showTradeCounter === true
  if (!profile?.id || !isCounterEnabled) return

  const max = profile.settings?.tradeCounterMax || 100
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
    logger.error('Error decrementing trade counter', 'OrderImport', err)
  }
}

const saveAllTrades = async() => {
  if (missingStrategyCount.value) return
  if (!confirm(`Are you sure you want to save all ${parsedTrades.value.length} trades?`)) return

  isSaving.value = true
  let savedCount = 0

  try {
    while (parsedTrades.value.length) {
      const trade = parsedTrades.value[0]
      // UI-only fields stay out of Firestore
      const { id, isNew: _isNew, isClosure, isPartial: _isPartial, partialSellPrice: _price, ...data } = trade
      if (isClosure && id) {
        await tradeService.updateTrade(id, data)
      } else {
        await tradeService.addTrade(data)
        await decrementTradeCounter()
      }
      // Remove each saved row at once, so pressing Save again after a failure can't add it twice
      parsedTrades.value.shift()
      savedCount++
    }

    showToast('success', 'Import Successful', `Successfully processed ${savedCount} trades.`)
    refreshDashboard()
    close()
  } catch (error) {
    logger.error('Error in bulk save', 'OrderImport', error)
    showToast('error', 'Import Failed', `Saved ${savedCount} trades. The ${parsedTrades.value.length} unsaved trade(s) are still listed; press Save to retry.`)
  } finally {
    isSaving.value = false
  }
}

const editTrade = (trade, _index) => {
  startEditingTrade(trade)
}

const removeTrade = (index) => {
  parsedTrades.value.splice(index, 1)
}

defineExpose({ open })
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 1rem;
}

.modal-content {
  background: var(--bg-ffffff);
  border-radius: var(--radius-card);
  width: 100%;
  max-width: 900px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 0 0 1px var(--color-border);
}

.modal-header {
  padding: 1.5rem;
  border-bottom: 1px solid var(--bd-e5e7eb);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.25rem;
  color: var(--fg-111827);
}

.close-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  color: var(--color-text-subtle);
  cursor: pointer;
}

.modal-body {
  padding: 1.5rem;
  overflow-y: auto;
  flex: 1;
}

.upload-section {
  padding: 3rem;
  display: flex;
  justify-content: center;
}

.upload-box {
  position: relative;
  border: 2px dashed var(--bd-d1d5db);
  border-radius: var(--radius-card);
  padding: 2.5rem;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  width: 100%;
  max-width: 400px;
}

.upload-box:focus-within {
  outline: 2px solid var(--color-focus);
  outline-offset: 3px;
}

.upload-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.upload-box:hover {
  border-color: #3b82f6;
  background: var(--bg-f0f9ff);
}

.upload-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
  display: block;
}

.import-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.summary-card {
  background: var(--bg-f9fafb);
  padding: 1rem;
  border-radius: var(--radius-card);
  border: 1px solid var(--bd-e5e7eb);
  display: flex;
  flex-direction: column;
}

.summary-card.primary {
  background: var(--bg-eff6ff);
  border-color: var(--bd-bfdbfe);
}

.summary-card .label {
  font-size: 0.75rem;
  color: var(--fg-6b7280);
  text-transform: uppercase;
  font-weight: 600;
}

.summary-card .value {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--fg-111827);
}

.global-settings {
  background: var(--color-surface-muted);
  padding: 1rem;
  border-radius: var(--radius-card);
  border: 1px solid var(--color-border);
  margin-bottom: 1.5rem;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

@media (max-width: 600px) {
  .global-settings {
    grid-template-columns: 1fr;
  }
}

.global-settings .form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.global-settings label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text);
}

.global-settings select {
  padding: 0.6rem;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-control);
  font-size: 0.9rem;
}

.table-container {
  border: 1px solid var(--bd-e5e7eb);
  border-radius: var(--radius-control);
  overflow: hidden;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

th {
  background: var(--bg-f9fafb);
  padding: 0.75rem 1rem;
  text-align: left;
  font-weight: 600;
  color: var(--fg-374151);
  border-bottom: 1px solid var(--bd-e5e7eb);
}

td {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--bd-e5e7eb);
  vertical-align: middle;
}

.symbol-info {
  display: flex;
  flex-direction: column;
}

.symbol-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.closure-badge {
  background: var(--bg-ede9fe);
  color: #5b21b6;
  font-size: 0.6rem;
  padding: 0.1rem 0.4rem;
  border-radius: var(--radius-control);
  font-weight: 700;
  border: 1px solid var(--bd-ddd6fe);
}

.trade-date {
  font-size: 0.7rem;
  color: var(--fg-6b7280);
  margin-top: 2px;
}

.type-badge {
  padding: 0.25rem 0.5rem;
  border-radius: var(--radius-control);
  font-size: 0.75rem;
  font-weight: 600;
}

.type-badge.buy { background: var(--bg-dcfce7); color: var(--fg-166534); }
.type-badge.sell { background: var(--bg-fee2e2); color: var(--fg-991b1b); }

.row-actions {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.btn-edit {
  background: var(--bg-f3f4f6);
  color: var(--fg-374151);
  border: 1px solid var(--bd-d1d5db);
  padding: 0.4rem 0.8rem;
  border-radius: var(--radius-control);
  font-size: 0.75rem;
  cursor: pointer;
}

.btn-remove {
  background: none;
  border: none;
  color: var(--color-loss-text);
  font-size: 1.25rem;
  cursor: pointer;
  padding: 0 0.5rem;
}

.modal-footer {
  padding: 1.5rem;
  border-top: 1px solid var(--color-border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
}

.footer-hint {
  margin: 0 auto 0 0;
  font-size: 13px;
  color: var(--color-warning-text);
}

.step-label {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--color-text-muted);
}

.row-strategy {
  min-width: 140px;
  padding: 6px 2rem 6px 8px;
  font-size: 13px;
}

.row-strategy.missing {
  border-color: var(--color-warning);
}

.btn-secondary {
  padding: 0.6rem 1.2rem;
  border: 1px solid var(--bd-d1d5db);
  background: var(--bg-ffffff);
  border-radius: var(--radius-control);
  cursor: pointer;
  font-weight: 500;
}

.btn-secondary.danger {
  color: var(--color-loss-text);
  border-color: var(--bd-fecaca);
}

.btn-primary {
  padding: 0.6rem 1.2rem;
  background: var(--color-accent);
  color: white;
  border: none;
  border-radius: var(--radius-control);
  cursor: pointer;
  font-weight: 600;
  transition: background 0.2s;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-accent);
}

.btn-primary:disabled {
  background: #94a3b8;
  cursor: not-allowed;
}

</style>
