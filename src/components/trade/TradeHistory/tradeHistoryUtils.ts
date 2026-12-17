/**
 * Utility functions for Trade History components
 */

/**
 * Format date to localized string
 */
export const formatDate = (dateStr: string): string => {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

/**
 * Format currency in INR
 */
export const formatCurrency = (amount: number | null | undefined, symbol = '₹'): string => {
  if (amount === null || amount === undefined) return ''

  const currencyMap: Record<string, string> = {
    '₹': 'INR',
    '$': 'USD',
    '€': 'EUR',
    '£': 'GBP',
    '¥': 'JPY'
  }

  const currency = currencyMap[symbol] || 'INR'

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount)
}

/**
 * Calculate P&L for a trade
 */
interface TradeForPnL {
  entryPrice?: number
  exitPrice?: number
  lots?: number
  type?: string
}

export const calculatePnL = (trade: TradeForPnL): number => {
  if (trade.entryPrice && trade.exitPrice && trade.lots) {
    const priceDiff = trade.exitPrice - trade.entryPrice
    const multiplier = trade.type === 'SELL' ? -1 : 1
    return priceDiff * trade.lots * multiplier
  }
  return 0
}

/**
 * Calendar days from the entry date to the exit date, or to today when there is none (0 on the entry day)
 */
export const daysSince = (dateStr: string, endStr?: string | null): number => {
  const start = new Date(dateStr)
  const end = endStr ? new Date(endStr) : new Date()
  start.setHours(0, 0, 0, 0)
  end.setHours(0, 0, 0, 0)
  return Math.round((end.getTime() - start.getTime()) / 86_400_000)
}

/**
 * Each trade's share of the total capital, as a percentage
 */
export const weightPct = (capitalUsed: number, totalCapital: number): string =>
  totalCapital > 0 ? `${((capitalUsed || 0) / totalCapital * 100).toFixed(1)}%` : '-'
