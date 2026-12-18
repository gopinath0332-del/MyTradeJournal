<script setup lang="ts">
import { ref, computed } from 'vue'
import { formatINR } from '@/utils/money'

// ── Inputs ──────────────────────────────────────────────────────────────────
const capital = ref<number>(100000)
const baseRisk = ref<number>(2)
const lotMultiplier = ref<number>(1) // units per lot: 1 for GOLDPETAL, 10 for CRUDEOIL Mini, etc.
const atrMultiplier = ref<number>(1.5)
const atr = ref<number | null>(50)
const entryPrice = ref<number | null>(null)

const STOP_PRESETS = [1, 1.5, 2, 3]

const rupees = (v: number): string => formatINR(v, 0)
const paise = (v: number): string => formatINR(v, 2)

// ── Calculations (unchanged rules) ──────────────────────────────────────────
const stopDistance = computed(() => (atr.value || 0) * (atrMultiplier.value || 0))
const riskAmount = computed(() => (capital.value || 0) * ((baseRisk.value || 0) / 100))
// Risk per lot = stop distance × units per lot
const riskPerLot = computed(() => stopDistance.value * (lotMultiplier.value || 1))
const lotsByRisk = computed(() => (riskPerLot.value > 0 ? riskAmount.value / riskPerLot.value : 0))
const finalLots = computed(() => (lotsByRisk.value > 0 ? Math.floor(lotsByRisk.value) : 0))
const actualRisk = computed(() => finalLots.value * riskPerLot.value)
const actualRiskPct = computed(() => (capital.value ? (actualRisk.value / capital.value) * 100 : 0))

const capitalDeployed = computed(() => {
  if (entryPrice.value && finalLots.value > 0) {
    return entryPrice.value * finalLots.value * (lotMultiplier.value || 1)
  }
  return null
})

// ── Stop check: stop distance in ATRs ───────────────────────────────────────
// Under 0.5× ATR the stop sits inside normal noise, so trade 50–75% of the size
const stopAtrs = computed(() => (stopDistance.value > 0 && atr.value ? stopDistance.value / atr.value : 0))
const stopZone = computed<'none' | 'tight' | 'normal' | 'wide'>(() => {
  if (stopAtrs.value === 0) return 'none'
  if (stopAtrs.value < 0.5) return 'tight'
  if (stopAtrs.value <= 1) return 'normal'
  return 'wide'
})
const stopMarker = computed(() => `${Math.min(stopAtrs.value / 3, 1) * 100}%`)
const tightAdvice = computed(() => {
  const low = Math.max(1, Math.floor(finalLots.value * 0.5))
  const high = Math.floor(finalLots.value * 0.75)
  if (high < 1) return 'Consider a wider stop.'
  return low === high ? `Consider ${low} lot${low === 1 ? '' : 's'}.` : `Consider ${low}–${high} lots.`
})

const emptyReason = computed(() => {
  if (!capital.value || !baseRisk.value) return 'Enter your capital and risk per trade.'
  if (!stopDistance.value) return 'Enter the ATR and a stop distance.'
  return `One lot risks ${paise(riskPerLot.value)}, more than your ${rupees(riskAmount.value)} budget. Use a closer stop or more capital.`
})
</script>

<template>
  <div class="calculator">
    <header class="page-header calc-header">
      <div class="page-title">
        <h1>Position size</h1>
        <p>How many lots to take so that hitting your stop loses only the risk you chose.</p>
      </div>
    </header>

    <div class="calc-layout">
      <form class="inputs surface-card" @submit.prevent>
        <fieldset>
          <legend>Account</legend>
          <div class="field-row">
            <label class="field">
              <span>Capital (₹)</span>
              <input
                v-model.number="capital"
                type="number"
                min="0"
                step="1000"
                inputmode="decimal"
              >
            </label>
            <label class="field">
              <span>Risk per trade (%)</span>
              <input
                v-model.number="baseRisk"
                type="number"
                min="0.1"
                step="0.1"
                inputmode="decimal"
              >
              <small>Most traders use 0.5–2%.</small>
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Instrument</legend>
          <div class="field-row">
            <label class="field">
              <span>Entry price (₹) <em>optional</em></span>
              <input
                v-model.number="entryPrice"
                type="number"
                min="0"
                step="0.01"
                inputmode="decimal"
                placeholder="e.g. 2450"
              >
            </label>
            <label class="field">
              <span>Units per lot</span>
              <input
                v-model.number="lotMultiplier"
                type="number"
                min="1"
                step="1"
                inputmode="numeric"
              >
              <small>1 for GOLDPETAL, 10 for CRUDEOIL Mini.</small>
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Stop</legend>
          <div class="field-row field-row--stop">
            <label class="field">
              <span>ATR (₹)</span>
              <input
                v-model.number="atr"
                type="number"
                min="0"
                step="0.01"
                inputmode="decimal"
              >
              <small>Average true range of the instrument.</small>
            </label>
            <div class="field">
              <span id="stop-label">Stop distance (× ATR)</span>
              <div class="stop-picker" role="group" aria-labelledby="stop-label">
                <button
                  v-for="preset in STOP_PRESETS"
                  :key="preset"
                  type="button"
                  class="preset"
                  :class="{ active: atrMultiplier === preset }"
                  :aria-pressed="atrMultiplier === preset"
                  @click="atrMultiplier = preset"
                >
                  {{ preset }}×
                </button>
                <input
                  v-model.number="atrMultiplier"
                  type="number"
                  min="0.1"
                  step="0.1"
                  inputmode="decimal"
                  aria-label="Custom stop distance in ATRs"
                  class="preset-input"
                >
              </div>
              <small>= {{ paise(stopDistance) }} per unit</small>
            </div>
          </div>
        </fieldset>
      </form>

      <aside class="result surface-card" aria-live="polite" aria-labelledby="result-title">
        <h2 id="result-title" class="result-label">
          Position size
        </h2>
        <template v-if="finalLots > 0">
          <p class="result-lots num">
            {{ finalLots }} <span>lot{{ finalLots === 1 ? '' : 's' }}</span>
          </p>

          <dl class="figures">
            <div>
              <dt>Money at risk</dt>
              <dd class="num">
                {{ rupees(actualRisk) }} <span>{{ actualRiskPct.toFixed(2) }}%</span>
              </dd>
            </div>
            <div>
              <dt>Stop distance</dt>
              <dd class="num">
                {{ paise(stopDistance) }} <span>{{ atrMultiplier }}× ATR</span>
              </dd>
            </div>
            <div>
              <dt>Risk per lot</dt>
              <dd class="num">
                {{ paise(riskPerLot) }}
              </dd>
            </div>
            <div>
              <dt>Capital needed</dt>
              <dd class="num">
                {{ capitalDeployed !== null ? rupees(capitalDeployed) : '—' }}
              </dd>
            </div>
          </dl>

          <div class="stop-check" :class="`zone-${stopZone}`">
            <div class="stop-scale" aria-hidden="true">
              <span class="stop-marker" :style="{ left: stopMarker }" />
            </div>
            <div class="stop-scale-labels" aria-hidden="true">
              <span>Tight</span><span>Normal</span><span>Wide</span>
            </div>
            <p v-if="stopZone === 'tight'">
              <strong>Tight stop.</strong> Under 0.5× ATR it sits inside normal noise and gets hit often. {{ tightAdvice }}
            </p>
            <p v-else-if="stopZone === 'normal'">
              <strong>Normal stop.</strong> Some room for everyday swings.
            </p>
            <p v-else>
              <strong>Wide stop.</strong> Likely to survive normal market swings.
            </p>
          </div>

          <RouterLink to="/trade" class="btn-primary log-link">
            Log this trade
          </RouterLink>

          <details class="workings">
            <summary>How it’s worked out</summary>
            <ol>
              <li>Risk budget: {{ rupees(capital) }} × {{ baseRisk }}% = <strong>{{ rupees(riskAmount) }}</strong></li>
              <li>Risk per lot: {{ paise(stopDistance) }} stop × {{ lotMultiplier }} unit{{ lotMultiplier === 1 ? '' : 's' }} = <strong>{{ paise(riskPerLot) }}</strong></li>
              <li>{{ rupees(riskAmount) }} ÷ {{ paise(riskPerLot) }} = {{ lotsByRisk.toFixed(2) }}, rounded down to <strong>{{ finalLots }}</strong></li>
            </ol>
          </details>
        </template>
        <template v-else>
          <p class="result-lots num result-empty">
            —
          </p>
          <p class="empty-reason">
            {{ emptyReason }}
          </p>
        </template>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.calculator {
  max-width: 1100px;
}

.calc-header {
  margin-bottom: 20px;
}

.calc-layout {
  display: grid;
  gap: 20px;
  align-items: start;
}

@media (min-width: 900px) {
  .calc-layout {
    grid-template-columns: minmax(0, 1fr) 340px;
  }

  .result {
    position: sticky;
    top: 24px;
  }
}

.inputs,
.result {
  padding: 20px;
}

fieldset {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}

/* a border-top would be cut by the legend; the inset shadow draws the divider instead */
fieldset + fieldset {
  margin-top: 20px;
  padding-top: 20px;
  box-shadow: inset 0 1px 0 var(--color-border);
}

/* float takes the legend out of the fieldset border so it sits inside like a heading */
legend {
  float: left;
  width: 100%;
  padding: 0;
  margin-bottom: 12px;
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
}

.field-row {
  clear: both;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.field-row--stop {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
}

@media (max-width: 560px) {
  .field-row,
  .field-row--stop {
    grid-template-columns: 1fr;
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.field > span {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.field em {
  font-style: normal;
  font-weight: 400;
  color: var(--color-text-subtle, var(--color-text-muted));
}

.field small {
  font-size: 12px;
  color: var(--color-text-muted);
}

.stop-picker {
  display: flex;
  gap: 6px;
}

.preset {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  padding: 0 4px;
  font-family: var(--font-mono);
  font-size: 13px;
}

.preset.active {
  background: var(--color-accent-soft);
  border-color: var(--color-focus);
  color: var(--color-accent-text);
}

.preset-input {
  flex: 1.3;
  min-width: 0;
  text-align: center;
}

/* ---------- Result ---------- */
.result-label {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.result-lots {
  margin: 4px 0 16px;
  font-size: 48px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--color-text);
}

.result-lots span {
  font-size: 18px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.result-empty {
  color: var(--color-text-muted);
}

.empty-reason {
  margin: 0;
  font-size: 14px;
  color: var(--color-text-muted);
}

.figures {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 16px;
  margin: 0 0 16px;
}

.figures dt {
  font-size: 12px;
  color: var(--color-text-muted);
}

.figures dd {
  margin: 2px 0 0;
  font-size: 15px;
}

.figures dd span {
  display: block;
  font-size: 12px;
  color: var(--color-text-muted);
}

.stop-check {
  padding: 12px;
  margin-bottom: 16px;
  border-radius: var(--radius-control);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
}

.stop-scale {
  position: relative;
  height: 6px;
  border-radius: 999px;
  /* tight under 0.5× (1/6 of the 0–3× scale), normal to 1× (1/3) */
  background: linear-gradient(
    to right,
    var(--color-warning) 0 16.6%,
    var(--color-info) 16.6% 33.3%,
    var(--color-profit) 33.3% 100%
  );
}

.stop-marker {
  position: absolute;
  top: 50%;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--color-surface);
  border: 3px solid var(--color-text);
  transform: translate(-50%, -50%);
}

.stop-scale-labels {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 11px;
  color: var(--color-text-muted);
}

.stop-check p {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--color-text-muted);
}

.stop-check strong {
  color: var(--color-text);
}

.zone-tight strong {
  color: var(--color-warning-text);
}

.log-link {
  width: 100%;
  justify-content: center;
}

.workings {
  margin-top: 16px;
  font-size: 13px;
  color: var(--color-text-muted);
}

.workings summary {
  cursor: pointer;
  color: var(--color-accent-text);
}

.workings ol {
  margin: 10px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 12px;
}

.workings strong {
  color: var(--color-text);
}
</style>
