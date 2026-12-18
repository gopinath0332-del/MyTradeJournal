// Enhanced caching service for Firebase data
class CacheService {
  private cache: Map<string, any>
  private expirationTimes: Map<string, number>
  private accessTimes: Map<string, number>
  private maxSize: number
  private defaultTTL: number

  constructor() {
    this.cache = new Map()
    this.expirationTimes = new Map()
    this.accessTimes = new Map()
    this.maxSize = 100 // Maximum number of cached items
    this.defaultTTL = 5 * 60 * 1000 // 5 minutes in milliseconds
  }

  // Set item in cache with optional TTL
  set(key: string, value: any, ttl: number = this.defaultTTL): void {
    this._evictIfNeeded()

    const expirationTime = Date.now() + ttl
    this.cache.set(key, value)
    this.expirationTimes.set(key, expirationTime)
    this.accessTimes.set(key, Date.now())
  }

  // Get item from cache
  get(key: string): any {
    const now = Date.now()

    // Check if item exists and is not expired
    if (!this.cache.has(key)) {
      return null
    }

    const expirationTime = this.expirationTimes.get(key)
    if (expirationTime && now > expirationTime) {
      this.delete(key)
      return null
    }

    // Update access time for LRU eviction
    this.accessTimes.set(key, now)
    return this.cache.get(key)
  }

  // Check if item exists and is valid
  has(key: string): boolean {
    return this.get(key) !== null
  }

  // Delete item from cache
  delete(key: string): void {
    this.cache.delete(key)
    this.expirationTimes.delete(key)
    this.accessTimes.delete(key)
  }

  // Clear all cache
  clear(): void {
    this.cache.clear()
    this.expirationTimes.clear()
    this.accessTimes.clear()
  }

  // Get cache statistics
  getStats() {
    const now = Date.now()
    let validEntries = 0
    let expiredEntries = 0

    this.expirationTimes.forEach((expirationTime) => {
      if (now <= expirationTime) {
        validEntries++
      } else {
        expiredEntries++
      }
    })

    return {
      totalEntries: this.cache.size,
      validEntries,
      expiredEntries,
      maxSize: this.maxSize
    }
  }

  // Clean up expired entries
  cleanup(): number {
    const now = Date.now()
    const keysToDelete: string[] = []

    this.expirationTimes.forEach((expirationTime, key) => {
      if (now > expirationTime) {
        keysToDelete.push(key)
      }
    })

    keysToDelete.forEach(key => this.delete(key))
    return keysToDelete.length
  }

  // Evict least recently used items if cache is full
  private _evictIfNeeded(): void {
    while (this.cache.size >= this.maxSize) {
      // Find the least recently used item
      let oldestKey: string | null = null
      let oldestTime = Date.now()

      this.accessTimes.forEach((accessTime, key) => {
        if (accessTime < oldestTime) {
          oldestTime = accessTime
          oldestKey = key
        }
      })

      if (oldestKey) {
        this.delete(oldestKey)
      } else {
        // Fallback: delete first item
        const firstKey = this.cache.keys().next().value
        if (firstKey) {
          this.delete(firstKey)
        }
      }
    }
  }

  // Generate cache key from parameters
  static generateKey(prefix: string, params: Record<string, any> = {}): string {
    const sortedParams = Object.keys(params)
      .sort()
      .reduce((result: Record<string, any>, key) => {
        result[key] = params[key]
        return result
      }, {})

    return `${prefix}:${JSON.stringify(sortedParams)}`
  }
}

// Create singleton instance
export const cacheService = new CacheService()
