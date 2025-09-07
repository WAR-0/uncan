import { useMemo, useEffect } from 'react'
import { useMetricsStore, initializeMetricsListeners } from '@/store/metrics'
import { Activity, AlertCircle, TrendingUp } from 'lucide-react'

interface MatrixViewProps {
  onCellClick?: (from: string, to: string) => void
}

export function MatrixView({ onCellClick }: MatrixViewProps) {
  const { agentList, getStats } = useMetricsStore()
  
  // Initialize listeners on mount
  useEffect(() => {
    initializeMetricsListeners()
  }, [])
  
  // Calculate severity color based on metrics
  const getSeverityColor = (stats: ReturnType<typeof getStats>) => {
    if (!stats || stats.count === 0) return 'transparent'
    
    // Color based on transmission time performance
    const avgTx = stats.tx_avg
    if (avgTx > 2000) return 'rgba(239, 68, 68, 0.3)' // Red - slow
    if (avgTx > 1000) return 'rgba(251, 191, 36, 0.3)' // Yellow - moderate
    return 'rgba(34, 197, 94, 0.3)' // Green - fast
  }
  
  // Get intensity based on count
  const getIntensity = (count: number) => {
    if (count === 0) return 0
    if (count < 5) return 0.3
    if (count < 10) return 0.6
    if (count < 20) return 0.8
    return 1.0
  }
  
  // Format time for display
  const formatTime = (ms: number) => {
    if (ms < 1000) return `${Math.round(ms)}ms`
    return `${(ms / 1000).toFixed(1)}s`
  }
  
  // Format relative time
  const formatRelativeTime = (timestamp: number) => {
    const now = Date.now()
    const diff = now - timestamp
    if (diff < 60000) return 'just now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    return `${Math.floor(diff / 3600000)}h ago`
  }
  
  // Build matrix data
  const matrixData = useMemo(() => {
    const data: Array<{
      from: string
      to: string
      stats: ReturnType<typeof getStats>
    }> = []
    
    agentList.forEach(from => {
      agentList.forEach(to => {
        if (from !== to) {
          const stats = getStats(from, to)
          if (stats && stats.count > 0) {
            data.push({ from, to, stats })
          }
        }
      })
    })
    
    return data
  }, [agentList, getStats])
  
  // Summary statistics
  const summary = useMemo(() => {
    let totalCount = 0
    let totalApproach = 0
    let totalTx = 0
    let activeConnections = 0
    
    matrixData.forEach(({ stats }) => {
      if (stats) {
        totalCount += stats.count
        totalApproach += stats.approach_avg * stats.count
        totalTx += stats.tx_avg * stats.count
        if (Date.now() - stats.last_activity < 60000) {
          activeConnections++
        }
      }
    })
    
    return {
      totalMessages: totalCount,
      avgApproach: totalCount > 0 ? totalApproach / totalCount : 0,
      avgTx: totalCount > 0 ? totalTx / totalCount : 0,
      activeConnections
    }
  }, [matrixData])
  
  if (agentList.length === 0) {
    return (
      <div className="p-4 text-center text-text-muted text-sm">
        No communication data yet. Agents will appear here once they start exchanging messages.
      </div>
    )
  }
  
  return (
    <div className="h-full flex flex-col">
      {/* Summary Stats */}
      <div className="px-3 py-2 border-b border-border-subtle bg-bg-secondary/30">
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1">
            <Activity className="w-3 h-3 text-accent" />
            <span className="text-text-muted">Messages:</span>
            <span className="text-text-primary font-medium">{summary.totalMessages}</span>
          </div>
          <div className="flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-green-500" />
            <span className="text-text-muted">Avg Approach:</span>
            <span className="text-text-primary font-medium">{formatTime(summary.avgApproach)}</span>
          </div>
          <div className="flex items-center gap-1">
            <AlertCircle className="w-3 h-3 text-yellow-500" />
            <span className="text-text-muted">Avg Tx:</span>
            <span className="text-text-primary font-medium">{formatTime(summary.avgTx)}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-text-muted">Active:</span>
            <span className="text-text-primary font-medium">{summary.activeConnections}</span>
          </div>
        </div>
      </div>
      
      {/* Matrix Table */}
      <div className="flex-1 overflow-auto p-2">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-20 bg-bg-primary border border-border-subtle p-1 text-xs text-text-muted">
                From\To
              </th>
              {agentList.map(agent => (
                <th 
                  key={agent}
                  className="sticky top-0 z-10 bg-bg-primary border border-border-subtle p-1 text-xs text-text-primary font-medium"
                  style={{ writingMode: 'vertical-lr', textOrientation: 'mixed', minWidth: '30px' }}
                >
                  {agent}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {agentList.map(from => (
              <tr key={from}>
                <td className="sticky left-0 z-10 bg-bg-primary border border-border-subtle p-1 text-xs text-text-primary font-medium">
                  {from}
                </td>
                {agentList.map(to => {
                  if (from === to) {
                    return (
                      <td 
                        key={to}
                        className="border border-border-subtle p-1 bg-bg-secondary/20"
                      >
                        <div className="w-full h-8" />
                      </td>
                    )
                  }
                  
                  const stats = getStats(from, to)
                  if (!stats || stats.count === 0) {
                    return (
                      <td 
                        key={to}
                        className="border border-border-subtle p-1 hover:bg-bg-secondary/30 cursor-pointer"
                        onClick={() => onCellClick?.(from, to)}
                      >
                        <div className="w-full h-8 flex items-center justify-center text-[10px] text-text-muted">
                          -
                        </div>
                      </td>
                    )
                  }
                  
                  const bgColor = getSeverityColor(stats)
                  const intensity = getIntensity(stats.count)
                  
                  return (
                    <td 
                      key={to}
                      className="border border-border-subtle p-1 hover:bg-accent/20 cursor-pointer relative group"
                      style={{ 
                        backgroundColor: bgColor,
                        opacity: 0.5 + intensity * 0.5
                      }}
                      onClick={() => onCellClick?.(from, to)}
                    >
                      <div className="w-full h-8 flex flex-col items-center justify-center">
                        <span className="text-xs font-bold text-text-primary">
                          {stats.count}
                        </span>
                        <span className="text-[9px] text-text-muted">
                          {formatTime(stats.tx_p50)}
                        </span>
                      </div>
                      
                      {/* Hover tooltip */}
                      <div className="absolute z-30 bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block">
                        <div className="bg-bg-primary border border-border-subtle rounded shadow-lg p-2 text-xs whitespace-nowrap">
                          <div className="font-medium text-text-primary mb-1">
                            {from} → {to}
                          </div>
                          <div className="space-y-0.5 text-[10px]">
                            <div className="flex justify-between gap-2">
                              <span className="text-text-muted">Count:</span>
                              <span className="text-text-primary">{stats.count}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-text-muted">Approach:</span>
                              <span className="text-text-primary">
                                {formatTime(stats.approach_p50)} (p50)
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-text-muted">Tx:</span>
                              <span className="text-text-primary">
                                {formatTime(stats.tx_p50)} (p50)
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-text-muted">Last:</span>
                              <span className="text-text-primary">
                                {formatRelativeTime(stats.last_activity)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {/* Legend */}
      <div className="px-3 py-2 border-t border-border-subtle bg-bg-secondary/30">
        <div className="flex items-center gap-4 text-[10px]">
          <span className="text-text-muted">Performance:</span>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(34, 197, 94, 0.5)' }} />
            <span className="text-text-muted">Fast (&lt;1s)</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(251, 191, 36, 0.5)' }} />
            <span className="text-text-muted">Moderate (1-2s)</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(239, 68, 68, 0.5)' }} />
            <span className="text-text-muted">Slow (&gt;2s)</span>
          </div>
        </div>
      </div>
    </div>
  )
}