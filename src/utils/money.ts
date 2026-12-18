// Money display helpers: Indian grouping, sign before the symbol (+₹1,250 / −₹500)

const MINUS = '−'

export const formatINR = (amount: number, decimals = 0): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(Math.abs(amount))

/** '+₹1,250', '−₹52,302', '₹0' */
export const formatSignedINR = (amount: number | null | undefined, decimals = 0): string => {
  const value = Number(amount) || 0
  const rounded = Number(value.toFixed(decimals))
  const body = formatINR(rounded, decimals)
  if (rounded > 0) return `+${body}`
  if (rounded < 0) return `${MINUS}${body}`
  return body
}

/** CSS class for a P&L figure: green, red or neutral */
export const pnlClass = (amount: number | null | undefined): 'pnl-pos' | 'pnl-neg' | 'pnl-flat' => {
  const value = Number(amount) || 0
  if (value > 0) return 'pnl-pos'
  if (value < 0) return 'pnl-neg'
  return 'pnl-flat'
}

/** ▲ / ▼ so P&L never relies on colour alone */
export const pnlArrow = (amount: number | null | undefined): string => {
  const value = Number(amount) || 0
  if (value > 0) return '▲'
  if (value < 0) return '▼'
  return ''
}

/** Short signed amount for tight spaces: '+₹950', '−₹1.9k', '+₹1.2L', '−₹3.4Cr' (lakh/crore, never million) */
export const formatCompactSignedINR = (amount: number | null | undefined, symbol = '₹'): string => {
  const value = Math.round(Number(amount) || 0)
  const abs = Math.abs(value)
  const short = (n: number, unit: string): string => `${Number(n.toFixed(1))}${unit}`
  const body = abs >= 1e7 ? short(abs / 1e7, 'Cr')
    : abs >= 1e5 ? short(abs / 1e5, 'L')
      : abs >= 1e3 ? short(abs / 1e3, 'k')
        : String(abs)
  const sign = value > 0 ? '+' : value < 0 ? MINUS : ''
  return `${sign}${symbol}${body}`
}
