import { useState, useEffect } from 'react';
import { getPerformanceReport } from '@/utils/performance';
import { Activity } from 'lucide-react';

interface PerformanceMonitorProps {
  className?: string;
}

export function PerformanceMonitor({ className = '' }: PerformanceMonitorProps) {
  const [report, setReport] = useState(getPerformanceReport());
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setReport(getPerformanceReport());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className={`relative ${className}`}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-1 px-2 py-1 text-xs text-text-tertiary hover:text-text-secondary transition-colors"
        title="Performance Metrics"
      >
        <Activity size={12} />
        <span>{report.current.fps}</span>
        {report.health.renderHealth}
      </button>

      {isExpanded && (
        <div className="absolute bottom-full right-0 mb-2 bg-bg-secondary border border-border-primary rounded-lg p-3 shadow-lg min-w-[250px]">
          <h3 className="text-sm font-medium text-text-primary mb-2">Performance Metrics</h3>
          
          <div className="space-y-2 text-xs">
            <div>
              <div className="flex justify-between items-center">
                <span className="text-text-tertiary">Terminal Latency:</span>
                <span className="text-text-secondary flex items-center gap-1">
                  {report.current.terminalLatency} {report.health.terminalHealth}
                </span>
              </div>
              <div className="text-text-tertiary text-[10px]">
                Avg: {report.summary.avgTerminalLatency}
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center">
                <span className="text-text-tertiary">Agent Response:</span>
                <span className="text-text-secondary flex items-center gap-1">
                  {report.current.agentResponse} {report.health.agentHealth}
                </span>
              </div>
              <div className="text-text-tertiary text-[10px]">
                Avg: {report.summary.avgAgentResponse}
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center">
                <span className="text-text-tertiary">Render FPS:</span>
                <span className="text-text-secondary flex items-center gap-1">
                  {report.current.fps} {report.health.renderHealth}
                </span>
              </div>
              <div className="text-text-tertiary text-[10px]">
                Avg: {report.summary.avgFPS}
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2 border-t border-border-secondary">
            <div className="flex items-center gap-2 text-[10px] text-text-tertiary">
              <span>✅ Good</span>
              <span>⚠️ Warning</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}