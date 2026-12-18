// Shared trade rules: P&L, open/closed and the date a trade's P&L belongs to.
// Pure and import-free so `npm test` can run it directly in Node.

type Num = number | string | null | undefined

export interface PartialExit {
  date?: string
  price?: Num
  lots?: Num
}

export interface TradeLike {
  type?: string
  entryPrice?: Num
  exitPrice?: Num
  lots?: Num
  lotMultiplier?: Num
  capitalUsed?: Num
  partialExits?: PartialExit[] | null
  fundingType?: string | null
  fundingCharge?: Num
  tradingCharge?: Num
  interestPaid?: Num
  entryDate?: string
  exitDate?: string | null
}

const num = (v: Num): number => {
  const n = parseFloat(String(v ?? ''))
  return isNaN(n) ? 0 : n
}

/** Net P&L: partial exits + remaining lots (valued at entry while open) + funding - charges - MTF interest. */
export function calcPnL(trade: TradeLike): { amount: number, percentage: number } {
  const entryPrice = num(trade.entryPrice)
  const lots = num(trade.lots)
  const lotMultiplier = num(trade.lotMultiplier) || 1
  const side = trade.type === 'SELL' ? -1 : 1
  let amount = 0
  let remainingLots = lots

  for (const exit of trade.partialExits || []) {
    const exitLots = num(exit.lots)
    if (!exitLots || !num(exit.price)) continue
    amount += (num(exit.price) - entryPrice) * exitLots * side * lotMultiplier
    remainingLots -= exitLots
  }

  if (remainingLots > 0) {
    const exitPrice = num(trade.exitPrice) || entryPrice
    amount += (exitPrice - entryPrice) * remainingLots * side * lotMultiplier
  }

  const interest = trade.fundingType === 'MTF' ? num(trade.interestPaid) : 0
  amount += num(trade.fundingCharge) - num(trade.tradingCharge) - interest
  amount = Math.round(amount * 100) / 100

  const capital = num(trade.capitalUsed)
  const percentage = capital > 0 ? Math.round((amount / capital) * 10000) / 100 : 0
  return { amount, percentage }
}

/** A trade is open until it has an exit date or an exit price. */
export function isOpenTrade(trade: TradeLike): boolean {
  return !trade.exitDate && !num(trade.exitPrice)
}

/** The date a trade's P&L is booked on: the exit date, else the entry date. */
export function pnlDate(trade: TradeLike): string {
  return trade.exitDate || trade.entryDate || ''
}

/** Today's date as YYYY-MM-DD in local time (toISOString() would give the UTC date). */
export function localToday(now: Date = new Date()): string {
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${mm}-${dd}`
}

/** Trades saved without a profileId belong to the default profile. */
export function belongsToProfile(
  trade: { profileId?: string | null },
  profileId: string,
  defaultProfileId: string | null
): boolean {
  return trade.profileId ? trade.profileId === profileId : profileId === defaultProfileId
}
