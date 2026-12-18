import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
  where,
  writeBatch
} from 'firebase/firestore'
import { db } from './config'
import { logger } from '@/utils/logger'
import { cacheService } from '@/utils/cache'
import { formatToISODate } from '@/utils/dateUtils'
import { pnlDate, belongsToProfile } from '@/utils/tradeCalc'
import { profileService } from './profileService'
import { authService } from './authService'
import type { Trade, TradeFilters } from '@/types'

const COLLECTION_NAME = 'trades'

// Profile switch or a different signed-in user: drop cached trades (cache keys carry no user id)
const resetCaches = (): void => {
  cacheService.clear()
  tradeService._allTradesRequest = null
  tradeService._defaultProfileId = null
}

if (typeof window !== 'undefined') {
  window.addEventListener('profile-changed', () => {
    logger.info('Profile changed, invalidating trade caches', 'tradeService')
    resetCaches()
  })
  authService.onAuthStateChanged(() => resetCaches())
}

export const tradeService = {
  // Helper to get default profile ID (cached)
  _defaultProfileId: null as string | null,
  // In-flight/cached read of all trades, shared by every view (cleared on any write, profile or user change)
  _allTradesRequest: null as Promise<Trade[]> | null,

  async _getDefaultProfileId(): Promise<string | null> {
    if (this._defaultProfileId) {
      return this._defaultProfileId
    }

    try {
      const profiles = await profileService.getAllProfiles()
      const defaultProfile = profiles.find(p => p.name === 'Default Profile' && p.type === 'live')

      if (defaultProfile?.id) {
        this._defaultProfileId = defaultProfile.id
        return defaultProfile.id
      }

      // If no default profile found, use (and remember) the first profile
      this._defaultProfileId = profiles[0]?.id || null
      return this._defaultProfileId
    } catch (error) {
      logger.warn('Could not get default profile ID', 'tradeService', error)
      return null
    }
  },

  // Helper to get current profile ID
  _getCurrentProfileId(): string | null {
    return profileService.getActiveProfileId()
  },

  // Helper to filter trades by profile on client side
  async _filterByProfile(trades: Trade[], selectedProfileId?: string): Promise<Trade[]> {
    if (selectedProfileId === 'all') {
      return trades
    }

    const profileId = selectedProfileId || this._getCurrentProfileId()
    if (!profileId) return trades

    // Get default profile ID for comparison
    const defaultProfileId = await this._getDefaultProfileId()

    return trades.filter(trade => belongsToProfile(trade, profileId, defaultProfileId))
  },

  // Every trade of the signed-in user that belongs to a profile (ignores the active profile)
  async getProfileTrades(profileId: string): Promise<Trade[]> {
    const userId = authService.getCurrentUserId()
    if (!userId) throw new Error('User must be authenticated to access trades')
    const snapshot = await getDocs(query(collection(db, COLLECTION_NAME), where('userId', '==', userId)))
    const defaultProfileId = await this._getDefaultProfileId()
    return snapshot.docs
      .map(d => ({ id: d.id, ...d.data() }) as Trade)
      .filter(trade => belongsToProfile(trade, profileId, defaultProfileId))
  },

  // Move all of a profile's trades to another profile (used before deleting a profile)
  async moveProfileTrades(fromProfileId: string, toProfileId: string): Promise<number> {
    const trades = await this.getProfileTrades(fromProfileId)
    // Firestore batches hold at most 500 writes
    for (let i = 0; i < trades.length; i += 450) {
      const batch = writeBatch(db)
      trades.slice(i, i + 450).forEach(trade => {
        batch.update(doc(db, COLLECTION_NAME, trade.id as string), { profileId: toProfileId })
      })
      await batch.commit()
    }
    // Trades without a profileId now carry one, so the default-profile guess must be redone
    this._defaultProfileId = null
    this._invalidateTradesCaches()
    logger.info(`Moved ${trades.length} trades from ${fromProfileId} to ${toProfileId}`, 'tradeService')
    return trades.length
  },

  // Create a new trade
  async addTrade(trade: Omit<Trade, 'id' | 'createdAt' | 'updatedAt'>): Promise<Trade> {
    try {
      const now = new Date().toISOString()
      let profileId = this._getCurrentProfileId()

      // If no active profile, assign to default profile
      if (!profileId) {
        profileId = await this._getDefaultProfileId()
      }

      // Get current user ID (required for auth)
      const userId = authService.getCurrentUserId()
      if (!userId) {
        throw new Error('User must be authenticated to create trades')
      }

      const tradeData = {
        ...trade,
        ...(profileId && { profileId }),
        userId, // Add userId to the trade
        createdAt: now,
        updatedAt: now
      }
      const docRef = await addDoc(collection(db, COLLECTION_NAME), tradeData)

      // Invalidate relevant caches
      this._invalidateTradesCaches()

      return { ...tradeData, id: docRef.id } as Trade
    } catch (error) {
      logger.error('Error adding trade', 'tradeService', error)
      throw error
    }
  },

  // Update an existing trade
  async updateTrade(id: string, trade: Partial<Trade>) {
    try {
      const tradeRef = doc(db, COLLECTION_NAME, id)
      await updateDoc(tradeRef, {
        ...trade,
        updatedAt: new Date().toISOString()
      })

      // Invalidate relevant caches
      this._invalidateTradesCaches()

      return { ...trade, id }
    } catch (error) {
      logger.error('Error updating trade', 'tradeService', error)
      throw error
    }
  },

  // Get a trade by ID
  async getTradeById(id: string): Promise<Trade | null> {
    try {
      const tradeRef = doc(db, COLLECTION_NAME, id)
      const docSnap = await getDoc(tradeRef)

      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Trade
      } else {
        return null
      }
    } catch (error) {
      logger.error('Error getting trade by ID', 'tradeService', error)
      throw error
    }
  },

  // Delete a trade
  async deleteTrade(id: string) {
    try {
      const tradeRef = doc(db, COLLECTION_NAME, id)
      await deleteDoc(tradeRef)

      // Invalidate relevant caches
      this._invalidateTradesCaches()

      return id
    } catch (error) {
      logger.error('Error deleting trade', 'tradeService', error)
      throw error
    }
  },

  // Get all trades (fallback without ordering)
  async getAllTradesSimple() {
    try {
      logger.info('Attempting to get all trades (simple)', 'tradeService')

      // Get current user ID
      const userId = authService.getCurrentUserId()
      if (!userId) {
        throw new Error('User must be authenticated to access trades')
      }

      // Query with userId filter for security
      const conditions = [where('userId', '==', userId)]
      const q = query(collection(db, COLLECTION_NAME), ...conditions)
      const querySnapshot = await getDocs(q)

      logger.info(`Successfully retrieved ${querySnapshot.size} trades (simple)`, 'tradeService')
      const allTrades = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Trade[]

      // Filter by active profile
      return await this._filterByProfile(allTrades)
    } catch (error) {
      logger.error('Error getting trades (simple)', 'tradeService', error)
      throw new Error(`Failed to retrieve trades: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  // All trades of the active profile. Cached: many views call this on mount.
  // Returns a fresh array each time so callers may sort it in place.
  async getAllTrades(): Promise<Trade[]> {
    if (!this._allTradesRequest) {
      this._allTradesRequest = this._fetchAllTrades()
      this._allTradesRequest.catch(() => { this._allTradesRequest = null })
    }
    return [...await this._allTradesRequest]
  },

  async _fetchAllTrades(): Promise<Trade[]> {
    try {
      logger.info('Attempting to get all trades with ordering', 'tradeService')

      // Get current user ID
      const userId = authService.getCurrentUserId()
      if (!userId) {
        throw new Error('User must be authenticated to access trades')
      }

      // Query with userId filter for security
      const q = query(
        collection(db, COLLECTION_NAME),
        where('userId', '==', userId),
        orderBy('entryDate', 'desc')
      )
      const querySnapshot = await getDocs(q)
      logger.info(`Successfully retrieved ${querySnapshot.size} trades with ordering`, 'tradeService')
      const allTrades = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Trade[]

      // Filter by active profile
      return await this._filterByProfile(allTrades)
    } catch (error) {
      logger.warn('Ordered query failed, falling back to simple query', 'tradeService', error)

      // Fallback to simple query
      try {
        return await this.getAllTradesSimple()
      } catch (fallbackError) {
        // Enhanced error handling for debugging
        logger.error('Both ordered and simple queries failed', 'tradeService', fallbackError)

        const err = fallbackError as { code?: string; message?: string }
        if (err.code === 'permission-denied') {
          throw new Error(`Permission denied accessing Firestore. Please check your Firestore security rules. See FIRESTORE_SETUP.md for instructions.`)
        } else if (err.code === 'not-found') {
          throw new Error(`Firestore database or collection '${COLLECTION_NAME}' not found. Please ensure Firestore is enabled in your Firebase project.`)
        } else if (err.code === 'unauthenticated') {
          throw new Error(`Authentication required. Please check your Firebase configuration and security rules.`)
        }

        throw new Error(`Failed to retrieve trades: ${err.message || fallbackError}`)
      }
    }
  },

  // Trades whose P&L falls in the given year (exit date, else entry date), newest first
  async getTradesByYear(year: number): Promise<Trade[]> {
    const trades = await this.getAllTrades()
    return trades
      .filter(trade => Number(pnlDate(trade).slice(0, 4)) === year)
      .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
  },

  // Years that have P&L, newest first
  async getAvailableYears(): Promise<number[]> {
    const trades = await this.getAllTrades()
    const years = new Set(trades.map(trade => Number(pnlDate(trade).slice(0, 4))).filter(Boolean))
    return [...years].sort((a, b) => b - a)
  },

  // Get trades with filters applied on server-side
  async getFilteredTrades(filters: TradeFilters = {}) {
    // Generate cache key from filters
    const cacheKey = `filtered-trades:${JSON.stringify(filters)}`

    // Try to get from cache first (short TTL for real-time data)
    const cached = cacheService.get(cacheKey)
    if (cached) {
      return cached
    }

    try {
      // Get current user ID
      const userId = authService.getCurrentUserId()
      if (!userId) {
        throw new Error('User must be authenticated to access trades')
      }

      let q = query(collection(db, COLLECTION_NAME))
      const conditions = [where('userId', '==', userId)] // Always filter by userId

      // Apply date range filter
      if (filters.startDate && filters.endDate) {
        conditions.push(where('entryDate', '>=', filters.startDate))
        conditions.push(where('entryDate', '<=', filters.endDate))
      } else if (filters.dateRange && filters.dateRange !== 'all') {
        const now = new Date()
        let startDate

        if (filters.dateRange === 'current-month') {
          startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
          const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).toISOString()
          conditions.push(where('entryDate', '>=', startDate))
          conditions.push(where('entryDate', '<=', endDate))
        } else if (filters.dateRange === 'last-month') {
          // Get the previous month
          const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
          const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)
          conditions.push(where('entryDate', '>=', lastMonth.toISOString()))
          conditions.push(where('entryDate', '<=', lastMonthEnd.toISOString()))
        } else if (filters.dateRange === 'last-3-months') {
          // Get the start of 3 months ago
          const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1)
          const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)
          conditions.push(where('entryDate', '>=', threeMonthsAgo.toISOString()))
          conditions.push(where('entryDate', '<=', lastMonthEnd.toISOString()))
        } else if (filters.dateRange === '7') {
          const daysBack = 7
          startDate = new Date()
          startDate.setDate(startDate.getDate() - daysBack)
          // entryDate is YYYY-MM-DD: a full timestamp would sort after that day and drop it
          conditions.push(where('entryDate', '>=', formatToISODate(startDate.toISOString())))
        }
      }

      // Apply symbol filter
      if (filters.symbol && filters.symbol !== 'all') {
        conditions.push(where('symbol', '==', filters.symbol))
      }

      // Build query with conditions
      if (conditions.length > 0) {
        q = query(collection(db, COLLECTION_NAME), ...conditions, orderBy('entryDate', 'desc'))
      } else {
        q = query(collection(db, COLLECTION_NAME), orderBy('entryDate', 'desc'))
      }

      const querySnapshot = await getDocs(q)
      let trades = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Trade[]

      // Apply profile filter first
      trades = await this._filterByProfile(trades, filters.profileId)

      if (filters.type && filters.type !== 'all') {
        trades = trades.filter(trade => {
          const side = 'type' in trade && typeof trade.type === 'string'
            ? trade.type
            : trade.tradeType
          return side === filters.type
        })
      }

      if (filters.strategy && filters.strategy !== 'all') {
        trades = trades.filter(trade => trade.strategy === filters.strategy)
      }

      if (filters.outcome && filters.outcome !== 'all') {
        trades = trades.filter(trade => {
          const pnl = Number(trade.pnlAmount ?? trade.pnl ?? 0)
          if (filters.outcome === 'profit') return pnl > 0
          if (filters.outcome === 'loss') return pnl < 0
          return pnl === 0
        })
      }

      // Apply profitability filter on client-side (since we can't easily do complex calculations in Firestore)
      if (filters.profitability && filters.profitability !== 'all') {
        trades = trades.filter(trade => {
          const pnl = Number(trade.pnlAmount ?? trade.pnl ?? 0)
          if (filters.profitability === 'profit') {
            return pnl > 0
          } else if (filters.profitability === 'loss') {
            return pnl < 0
          }
          return true
        })
      }

      // Cache the results (1 minute TTL for filtered data)
      cacheService.set(cacheKey, trades, 60 * 1000)

      return trades
    } catch (error) {
      logger.error('Error getting filtered trades', 'tradeService', error)
      throw error
    }
  },

  // Unique symbols of the active profile
  async getUniqueSymbols(): Promise<string[]> {
    const trades = await this.getAllTrades()
    return [...new Set(trades.map(trade => trade.symbol))].sort()
  },

  // Cache management methods
  _invalidateTradesCaches() {
    this._allTradesRequest = null
    cacheService.clear()
  },

  // Get cache statistics for debugging
  getCacheStats() {
    return cacheService.getStats()
  },

  // Clear all caches
  clearAllCaches() {
    cacheService.clear()
  }
}
