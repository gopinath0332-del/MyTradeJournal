import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calcPnL, isOpenTrade, pnlDate, localToday, belongsToProfile } from './tradeCalc.ts'

test('BUY and SELL P&L, with lot multiplier', () => {
  assert.equal(calcPnL({ type: 'BUY', entryPrice: 100, exitPrice: 110, lots: 10 }).amount, 100)
  assert.equal(calcPnL({ type: 'SELL', entryPrice: 100, exitPrice: 110, lots: 10 }).amount, -100)
  assert.equal(calcPnL({ type: 'BUY', entryPrice: 100, exitPrice: 101, lots: 2, lotMultiplier: 50 }).amount, 100)
})

test('partial exit, rest still open, valued at entry', () => {
  const t = { type: 'BUY', entryPrice: 100, lots: 100, partialExits: [{ price: 120, lots: 40 }] }
  assert.equal(calcPnL(t).amount, 800)
})

test('MTF interest and charges come off; interest ignored for non-MTF', () => {
  const t = { type: 'BUY', entryPrice: 100, exitPrice: 110, lots: 100, interestPaid: 300, tradingCharge: 20, capitalUsed: 10000 }
  assert.deepEqual(calcPnL({ ...t, fundingType: 'MTF' }), { amount: 680, percentage: 6.8 })
  assert.equal(calcPnL({ ...t, fundingType: 'CASH' }).amount, 980)
})

test('open / closed and booking date', () => {
  assert.equal(isOpenTrade({ exitPrice: null, exitDate: '' }), true)
  assert.equal(isOpenTrade({ exitDate: '2026-01-05' }), false)
  assert.equal(isOpenTrade({ exitPrice: 10 }), false)
  assert.equal(pnlDate({ entryDate: '2025-12-28', exitDate: '2026-01-05' }), '2026-01-05')
  assert.equal(pnlDate({ entryDate: '2025-12-28' }), '2025-12-28')
})

test('localToday uses the local date', () => {
  assert.equal(localToday(new Date(2026, 0, 2, 1, 0)), '2026-01-02')
})

test('trades without a profileId belong to the default profile only', () => {
  assert.equal(belongsToProfile({ profileId: 'a' }, 'a', 'd'), true)
  assert.equal(belongsToProfile({ profileId: 'a' }, 'b', 'd'), false)
  assert.equal(belongsToProfile({}, 'd', 'd'), true)
  assert.equal(belongsToProfile({ profileId: null }, 'a', 'd'), false)
  assert.equal(belongsToProfile({}, 'a', null), false)
})
