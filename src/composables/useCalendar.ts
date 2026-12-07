import { ref, type Ref } from 'vue'
import { tradeService } from '@/firebase/tradeService'
import { logger } from '@/utils/logger'
import type { Trade } from '@/types'

interface CalendarComposable {
  currentMonth: Ref<number>
  currentYear: Ref<number>
  calendarData: Ref<Trade[]>
  weekdayHistory: Ref<Trade[]>
  weekdayHistoryLoading: Ref<boolean>
  weekdayHistoryError: Ref<string | null>
  isLoading: Ref<boolean>
  error: Ref<string | null>
  initializeCalendar: (_profileId?: string) => Promise<void>
  goToPreviousMonth: (_profileId?: string) => Promise<void>
  goToNextMonth: (_profileId?: string) => Promise<void>
  retryCalendar: (_profileId?: string) => Promise<void>
  clearErrors: () => void
  loadCalendarData: (_profileId?: string) => Promise<void>
}

export function useCalendar(): CalendarComposable {
  // State
  const currentMonth = ref<number>(new Date().getMonth())
  const currentYear = ref<number>(new Date().getFullYear())
  const calendarData = ref<Trade[]>([])
  const tradesCache = ref<Map<string, Trade[]>>(new Map())
  const weekdayHistory = ref<Trade[]>([])
  const weekdayHistoryLoading = ref<boolean>(false)
  const weekdayHistoryError = ref<string | null>(null)
  const weekdayHistoryCache = ref<Map<string, Trade[]>>(new Map())
  let loadVersion = 0

  // Loading states
  const isLoading = ref<boolean>(false)

  // Error states
  const error = ref<string | null>(null)

  // Get trades for current month (with caching)
  const getTradesForMonth = async(year: number, month: number, profileId?: string): Promise<Trade[]> => {
    const cacheKey = `${year}-${month}:${profileId || 'active'}`
    if (tradesCache.value.has(cacheKey)) {
      return tradesCache.value.get(cacheKey) || []
    }

    try {
      // Get first and last day of the month
      const firstDay = new Date(year, month, 1)
      const lastDay = new Date(year, month + 1, 0)

      // Format dates using local parts to avoid UTC offset shifting the date (e.g. IST +5:30)
      const toLocalISO = (d: Date) => {
        const y = d.getFullYear()
        const m = String(d.getMonth() + 1).padStart(2, '0')
        const day = String(d.getDate()).padStart(2, '0')
        return `${y}-${m}-${day}`
      }
      const startDate = toLocalISO(firstDay)
      const endDate = toLocalISO(lastDay)

      // Get trades using the existing trade service
      const trades = await tradeService.getFilteredTrades({
        dateRange: 'custom' as const,
        startDate,
        endDate: `${endDate}T23:59:59.999Z`,
        symbol: 'all' as const,
        type: 'all' as const,
        profitability: 'all' as const,
        profileId
      })

      tradesCache.value.set(cacheKey, trades)
      return trades
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      logger.error('Error fetching trades for month:', `Year: ${year}, Month: ${month}, Error: ${errorMessage}`)
      throw new Error(`Failed to load trades for ${getMonthName(month)} ${year}. Please check your connection and try again.`)
    }
  }

  const getWeekdayHistory = async(year: number, month: number, profileId?: string): Promise<Trade[]> => {
    const cacheKey = `${year}-${month}:${profileId || 'active'}`
    if (weekdayHistoryCache.value.has(cacheKey)) {
      return weekdayHistoryCache.value.get(cacheKey) || []
    }

    const rangeEnd = new Date(year, month + 1, 0)
    const rangeStart = new Date(year, month - 11, 1)
    const toLocalISO = (date: Date): string => {
      const monthPart = String(date.getMonth() + 1).padStart(2, '0')
      const dayPart = String(date.getDate()).padStart(2, '0')
      return `${date.getFullYear()}-${monthPart}-${dayPart}`
    }

    try {
      const trades = await tradeService.getFilteredTrades({
        dateRange: 'custom',
        startDate: toLocalISO(rangeStart),
        endDate: `${toLocalISO(rangeEnd)}T23:59:59.999Z`,
        symbol: 'all',
        type: 'all',
        profitability: 'all',
        profileId
      })

      weekdayHistoryCache.value.set(cacheKey, trades)
      return trades
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err)
      logger.error(
        'Error fetching historical weekday data:',
        `Year: ${year}, Month: ${month}, Error: ${errorMessage}`
      )
      throw new Error('Unable to load historical weekday insights. Please try again.')
    }
  }

  // Load calendar data for current month
  const loadCalendarData = async(profileId?: string): Promise<void> => {
    const requestVersion = ++loadVersion
    const year = currentYear.value
    const month = currentMonth.value
    isLoading.value = true
    error.value = null
    weekdayHistory.value = []
    weekdayHistoryLoading.value = true
    weekdayHistoryError.value = null

    try {
      const trades = await getTradesForMonth(year, month, profileId)
      if (requestVersion !== loadVersion) return
      calendarData.value = trades
    } catch (err) {
      if (requestVersion !== loadVersion) return
      const errorMessage = err instanceof Error ? err.message : String(err)
      error.value = errorMessage
      calendarData.value = []
    } finally {
      if (requestVersion === loadVersion) isLoading.value = false
    }

    try {
      const trades = await getWeekdayHistory(year, month, profileId)
      if (requestVersion !== loadVersion) return
      weekdayHistory.value = trades
    } catch (err) {
      if (requestVersion !== loadVersion) return
      weekdayHistory.value = []
      weekdayHistoryError.value = err instanceof Error ? err.message : String(err)
    } finally {
      if (requestVersion === loadVersion) weekdayHistoryLoading.value = false
    }
  }

  // Navigation methods
  const goToPreviousMonth = async(profileId?: string): Promise<void> => {
    if (currentMonth.value === 0) {
      currentMonth.value = 11
      currentYear.value--
    } else {
      currentMonth.value--
    }
    await loadCalendarData(profileId)
  }

  const goToNextMonth = async(profileId?: string): Promise<void> => {
    if (currentMonth.value === 11) {
      currentMonth.value = 0
      currentYear.value++
    } else {
      currentMonth.value++
    }
    await loadCalendarData(profileId)
  }

  // Helper function to get month name
  const getMonthName = (monthIndex: number): string => {
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ]
    return monthNames[monthIndex] || 'Unknown'
  }

  // Initialize calendar
  const initializeCalendar = async(profileId?: string): Promise<void> => {
    await loadCalendarData(profileId)
  }

  // Retry function
  const retryCalendar = async(profileId?: string): Promise<void> => {
    // Clear cache for current month and reload
    const cacheKey = `${currentYear.value}-${currentMonth.value}:${profileId || 'active'}`
    tradesCache.value.delete(cacheKey)
    weekdayHistoryCache.value.delete(cacheKey)
    await loadCalendarData(profileId)
  }

  // Clear errors
  const clearErrors = (): void => {
    error.value = null
  }

  return {
    // State
    currentMonth,
    currentYear,
    calendarData,
    weekdayHistory,
    weekdayHistoryLoading,
    weekdayHistoryError,

    // Loading states
    isLoading,

    // Error states
    error,

    // Methods
    initializeCalendar,
    goToPreviousMonth,
    goToNextMonth,
    retryCalendar,
    clearErrors,
    loadCalendarData
  }
}
