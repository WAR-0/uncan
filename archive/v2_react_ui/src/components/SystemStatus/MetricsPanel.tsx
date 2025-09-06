import { useMetricsStore } from '@/store/metrics'
import { useState, useEffect } from 'react'
import { invoke } from '@/utils/tauriApi'
import { AlertTriangle } from 'lucide-react'

interface AgentUsage {
  window_s: number
  tokens: {
    in: number
    out: number
    total: number
  }
  budget: number
  last_llm_call_s?: number | null
}

interface AgentConfig {
  id: string
  name: string
  status: string
  color: string
}

export function MetricsPanel() {
  const summary = useMetricsStore(s => s.summary)
  const lastUpdatedIso = useMetricsStore(s => s.lastUpdatedIso)
  const [agentUsage, setAgentUsage] = useState<Record<string, AgentUsage>>({})
  const [agents, setAgents] = useState<AgentConfig[]>([])

  useEffect(() => {
    const fetchAgents = async () => {
      try {
        const agentList = await invoke('list_agents') as AgentConfig[]
        setAgents(agentList)
      } catch (e) {
        // Suppress noisy startup error until DB is ready
        const msg = e instanceof Error ? e.message : String(e)
        if (msg !== 'AGENTS_DB_NOT_READY') {
          console.warn('Failed to fetch agents', e)
        }
      }
    }

    const fetchUsage = async () => {
      try {
        const usage = await invoke('get_agent_usage') as Record<string, AgentUsage>
        setAgentUsage(usage)
      } catch (e) {
        console.warn('Failed to fetch agent usage', e)
      }
    }

    fetchAgents()
    fetchUsage()
    
    const interval = setInterval(fetchUsage, 2000)
    return () => clearInterval(interval)
  }, [])

  if (!summary) {
    return (
      <div className="absolute top-4 right-4 bg-[rgba(0,0,0,0.5)] text-xs text-white rounded px-3 py-2">
        Metrics: waiting for snapshot…
      </div>
    )
  }

  const turnsAvgMs = summary?.scheduler?.avg_turn_elapsed_ms ?? '—'
  const prCount = summary?.delivery?.prs_total ?? '—'
  const errors = summary?.errors?.count ?? 0
  const leaseConflicts = summary?.leases?.conflicts ?? 0

  return (
    <div className="absolute top-4 right-4 bg-[rgba(0,0,0,0.5)] text-xs text-white rounded px-3 py-2 space-y-2 max-w-sm">
      <div className="font-semibold">System Metrics</div>
      
      <div className="space-y-1">
        <div>Avg turn ms: {turnsAvgMs}</div>
        <div>PRs: {prCount}</div>
        <div>Errors: {errors}</div>
        <div>Lease conflicts: {leaseConflicts}</div>
      </div>

      {agents.length > 0 && (
        <>
          <div className="border-t border-white/20 pt-2 mt-2">
            <div className="font-semibold mb-1">Agent Token Usage (per minute)</div>
            <div className="space-y-1">
              {agents
                .filter(agent => agent.status === 'active')
                .map(agent => {
                  const usage = agentUsage[agent.id]
                  if (!usage) return null
                  
                  const percentUsed = (usage.tokens.total / usage.budget) * 100
                  
                  // Color thresholds: <70% normal (green), 70-90% warn (yellow), >90% danger (red)
                  let barColor = 'bg-green-500'
                  let showWarning = false
                  
                  if (percentUsed >= 90) {
                    barColor = 'bg-red-500'
                    showWarning = true
                  } else if (percentUsed >= 70) {
                    barColor = 'bg-yellow-500'
                    showWarning = true
                  }
                  
                  // Format last LLM call timestamp
                  let lastLLMText = 'Never'
                  if (usage.last_llm_call_s !== null && usage.last_llm_call_s !== undefined) {
                    if (usage.last_llm_call_s < 60) {
                      lastLLMText = `${usage.last_llm_call_s}s ago`
                    } else if (usage.last_llm_call_s < 3600) {
                      lastLLMText = `${Math.floor(usage.last_llm_call_s / 60)}m ago`
                    } else {
                      lastLLMText = `${Math.floor(usage.last_llm_call_s / 3600)}h ago`
                    }
                  }
                  
                  const tooltipContent = `Tokens In: ${usage.tokens.in}\nTokens Out: ${usage.tokens.out}\nLast LLM Call: ${lastLLMText}`
                  
                  return (
                    <div key={agent.id} className="flex items-center gap-2">
                      <div 
                        className="w-2 h-2 rounded-full flex-shrink-0" 
                        style={{ backgroundColor: agent.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">{agent.name}</span>
                          <span className="text-[10px] opacity-70">
                            {usage.tokens.total}/{usage.budget}
                          </span>
                        </div>
                        <div 
                          className="h-1 bg-white/20 rounded-full overflow-hidden mt-0.5 relative group"
                          title={tooltipContent}
                        >
                          <div 
                            className={`h-full transition-all ${barColor}`}
                            style={{ width: `${Math.min(percentUsed, 100)}%` }}
                          />
                          {/* Percentage label */}
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-[8px] text-white font-medium drop-shadow-sm">
                              {Math.round(percentUsed)}% of {usage.budget}/{usage.window_s}s
                            </span>
                          </div>
                        </div>
                      </div>
                      {showWarning && (
                        <AlertTriangle className={`w-3 h-3 flex-shrink-0 ${
                          percentUsed >= 90 ? 'text-red-500' : 'text-yellow-500'
                        }`} />
                      )}
                    </div>
                  )
                })}
            </div>
          </div>
        </>
      )}

      <div className="opacity-70 text-[10px] pt-1">Updated: {lastUpdatedIso}</div>
      
      <button
        className="mt-1 border border-white/30 px-2 py-0.5 rounded hover:bg-white/10 text-[10px]"
        onClick={async () => {
          try {
            const json = await invoke('get_metrics_snapshot')
            const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `metrics-snapshot-${new Date().toISOString()}.json`
            a.click()
            URL.revokeObjectURL(url)
          } catch (e) {
            console.warn('Failed to export metrics snapshot', e)
          }
        }}
      >
        Download run report
      </button>
    </div>
  )
}