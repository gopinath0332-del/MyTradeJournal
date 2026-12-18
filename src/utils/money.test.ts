import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatSignedINR, formatCompactSignedINR, pnlClass, pnlArrow } from './money.ts'

test('Indian grouping with sign before the symbol', () => {
  assert.equal(formatSignedINR(2398494), '+₹23,98,494')
  assert.equal(formatSignedINR(-52302), '−₹52,302')
  assert.equal(formatSignedINR(12345678.9, 2), '+₹1,23,45,678.90')
  assert.equal(formatSignedINR(999), '+₹999')
})

test('zero, rounding to zero and missing values have no sign', () => {
  assert.equal(formatSignedINR(0), '₹0')
  assert.equal(formatSignedINR(-0.4), '₹0')
  assert.equal(formatSignedINR(null), '₹0')
  assert.equal(pnlClass(undefined), 'pnl-flat')
  assert.equal(pnlArrow(0), '')
})

test('class and arrow follow the sign', () => {
  assert.equal(pnlClass(5), 'pnl-pos')
  assert.equal(pnlClass(-5), 'pnl-neg')
  assert.equal(pnlArrow(5), '▲')
  assert.equal(pnlArrow(-5), '▼')
})

test('compact amounts use k, lakh and crore with the sign before the symbol', () => {
  assert.equal(formatCompactSignedINR(950.4), '+₹950')
  assert.equal(formatCompactSignedINR(-1909.02), '−₹1.9k')
  assert.equal(formatCompactSignedINR(-4000), '−₹4k')
  assert.equal(formatCompactSignedINR(125000), '+₹1.3L')
  assert.equal(formatCompactSignedINR(-34000000), '−₹3.4Cr')
  assert.equal(formatCompactSignedINR(0), '₹0')
  assert.equal(formatCompactSignedINR(1500, '$'), '+$1.5k')
})
