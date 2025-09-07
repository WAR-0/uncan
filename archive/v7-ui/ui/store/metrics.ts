import { create } from 'zustand'
import { SwarmEventBus } from '@/components/SwarmVisualization/swarm-events'

interface PairMetrics {
  count: number
  approach_ms: number[]
  tx_ms: number[]
  last_activity: number
}

interface MetricsState {
  summary: any | null
  lastUpdatedIso: string | null
  setSummary: (summary: any) => void
  clear: () => void
  
  // Communication metrics
  pairMetrics: Map<string, PairMetrics>
  agentList: string[]
  
  // Reply intent metrics
  replyIntentsReceived: number
  incrementReplyIntents: () => void
  
  // Actions
  recordApproach: (from: string, to: string, ms: number) => void
  recordTransmission: (from: string, to: string, ms: number) => void
  getMetrics: (from: string, to: string) => PairMetrics | null
  getStats: (from: string, to: string) => {
    count: number
    approach_avg: number
    approach_p50: number
    approach_p95: number
    tx_avg: number
    tx_p50: number
    tx_p95: number
    last_activity: number
  } | null
  clearOldMetrics: (ageMs: number) => void
}

// Helper to create pair key
const getPairKey = (from: string, to: string): string => {
  return `${from}→${to}`
}

// Calculate percentile
const percentile = (arr: number[], p: number): number => {
  if (arr.length === 0) return 0
  const sorted = [...arr].sort((a, b) => a - b)
  const index = Math.ceil((p / 100) * sorted.length) - 1
  return sorted[Math.max(0, index)]
}

// Calculate average
const average = (arr: number[]): number => {
  if (arr.length === 0) return 0
  return arr.reduce((a, b) => a + b, 0) / arr.length
}

export const useMetricsStore = create<MetricsState>((set, get) => ({
  summary: null,
  lastUpdatedIso: null,
  setSummary: (summary) => set({ summary, lastUpdatedIso: new Date().toISOString() }),
  clear: () => set({ summary: null, lastUpdatedIso: null }),
  
  // Communication metrics
  pairMetrics: new Map(),
  agentList: [],
  
  // Reply intent metrics
  replyIntentsReceived: 0,
  incrementReplyIntents: () => set((state) => ({ replyIntentsReceived: state.replyIntentsReceived + 1 })),
  
  recordApproach: (from: string, to: string, ms: number) => {
    set((state) => {
      const key = getPairKey(from, to)
      const existing = state.pairMetrics.get(key) || {
        count: 0,
        approach_ms: [],
        tx_ms: [],
        last_activity: Date.now()
      }
      
      // Keep last 100 samples for memory efficiency
      const approach_ms = [...existing.approach_ms, ms].slice(-100)
      
      const updated = new Map(state.pairMetrics)
      updated.set(key, {
        ...existing,
        approach_ms,
        last_activity: Date.now()
      })
      
      // Update agent list
      const agents = new Set(state.agentList)
      agents.add(from)
      agents.add(to)
      
      return {
        pairMetrics: updated,
        agentList: Array.from(agents).sort()
      }
    })
  },
  
  recordTransmission: (from: string, to: string, ms: number) => {
    set((state) => {
      const key = getPairKey(from, to)
      const existing = state.pairMetrics.get(key) || {
        count: 0,
        approach_ms: [],
        tx_ms: [],
        last_activity: Date.now()
      }
      
      // Keep last 100 samples for memory efficiency
      const tx_ms = [...existing.tx_ms, ms].slice(-100)
      
      const updated = new Map(state.pairMetrics)
      updated.set(key, {
        ...existing,
        count: existing.count + 1,
        tx_ms,
        last_activity: Date.now()
      })
      
      // Update agent list
      const agents = new Set(state.agentList)
      agents.add(from)
      agents.add(to)
      
      return {
        pairMetrics: updated,
        agentList: Array.from(agents).sort()
      }
    })
  },
  
  getMetrics: (from: string, to: string) => {
    const key = getPairKey(from, to)
    return get().pairMetrics.get(key) || null
  },
  
  getStats: (from: string, to: string) => {
    const metrics = get().getMetrics(from, to)
    if (!metrics) return null
    
    return {
      count: metrics.count,
      approach_avg: average(metrics.approach_ms),
      approach_p50: percentile(metrics.approach_ms, 50),
      approach_p95: percentile(metrics.approach_ms, 95),
      tx_avg: average(metrics.tx_ms),
      tx_p50: percentile(metrics.tx_ms, 50),
      tx_p95: percentile(metrics.tx_ms, 95),
      last_activity: metrics.last_activity
    }
  },
  
  clearOldMetrics: (ageMs: number) => {
    set((state) => {
      const now = Date.now()
      const updated = new Map()
      
      state.pairMetrics.forEach((metrics, key) => {
        if (now - metrics.last_activity < ageMs) {
          updated.set(key, metrics)
        }
      })
      
      return { pairMetrics: updated }
    })
  }
}))

// Initialize SwarmEventBus listeners
let initialized = false

export function initializeMetricsListeners() {
  if (initialized) return
  initialized = true
  
  const store = useMetricsStore.getState()
  
  // Listen for chase started (approach time)
  SwarmEventBus.on('chase_started', (event) => {
    const approachMs = (event as any).approach_ms
    if (approachMs) {
      store.recordApproach(event.from, event.to, approachMs)
    }
  })
  
  // Listen for exchange end (transmission time)
  SwarmEventBus.on('exchange_end', (event) => {
    const txDuration = (event as any).tx_duration || (event as any).duration
    if (txDuration) {
      store.recordTransmission(event.from, event.to, txDuration)
    }
  })
  
  // Listen for message delivered (alternative transmission time)
  SwarmEventBus.on('message_delivered', (event) => {
    const txMs = (event as any).txMs
    if (txMs && event.from && event.to) {
      store.recordTransmission(event.from, event.to, txMs)
    }
  })
  
  // Clean up old metrics every minute
  setInterval(() => {
    store.clearOldMetrics(10 * 60 * 1000) // Clear metrics older than 10 minutes
  }, 60 * 1000)
}
