import { memo, useCallback, CSSProperties } from 'react';
import { VariableSizeList as List } from 'react-window';
import { ChevronDown, ChevronRight, AlertCircle, AlertTriangle } from 'lucide-react';
import type { MessageBurst, AgentChatter } from './types';

interface VirtualizedBurstListProps {
  bursts: MessageBurst[];
  expandedBursts: Set<number>;
  stubProgress: Map<string, number>;
  toggleBurst: (index: number, burstId?: string) => void;
  formatTime: (timestamp?: string) => string;
  formatTimeRange: (start: string, end: string) => string;
  height: number;
  width: number;
}

interface BurstRowProps {
  index: number;
  style: CSSProperties;
  data: {
    bursts: MessageBurst[];
    expandedBursts: Set<number>;
    stubProgress: Map<string, number>;
    toggleBurst: (index: number, burstId?: string) => void;
    formatTime: (timestamp?: string) => string;
    formatTimeRange: (start: string, end: string) => string;
  };
}

const BurstRow = memo(({ index, style, data }: BurstRowProps) => {
  const { bursts, expandedBursts, stubProgress, toggleBurst, formatTime, formatTimeRange } = data;
  const burst = bursts[index];
  const isExpanded = expandedBursts.has(index);

  return (
    <div style={style}>
      <div className="p-2">
        <div className="bg-bg-secondary/30 border border-border-subtle rounded overflow-hidden">
          {/* Burst summary */}
          <button
            onClick={() => toggleBurst(index, burst.id)}
            className="w-full px-2 py-1.5 flex items-center gap-2 hover:bg-bg-secondary/50 text-left"
            aria-expanded={isExpanded}
            aria-label={`Agent discussion burst with ${burst.count} messages`}
          >
            <span className="text-text-muted">
              {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </span>
            <span className="flex-1 text-xs text-text-primary">
              {burst.participants.size} agent{burst.participants.size !== 1 ? 's' : ''} • {burst.count} msg{burst.count !== 1 ? 's' : ''} • {formatTimeRange(burst.startTime, burst.endTime)}
            </span>
            {burst.unreadCount > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/20 text-accent font-medium">
                {burst.unreadCount}
              </span>
            )}
            {burst.highestLevel === 'error' && (
              <span className="text-xs px-1 py-0.5 rounded bg-red-500/20 text-red-500 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
              </span>
            )}
            {burst.highestLevel === 'warn' && (
              <span className="text-xs px-1 py-0.5 rounded bg-yellow-500/20 text-yellow-500 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
              </span>
            )}
          </button>
          
          {/* Expanded burst content */}
          {isExpanded && (
            <div className="px-2 py-1 border-t border-border-subtle space-y-1">
              {burst.messages.map((message: AgentChatter, msgIndex: number) => (
                <div
                  key={msgIndex}
                  className={`text-xs p-1.5 rounded relative ${
                    message.is_stub
                      ? 'bg-bg-secondary/30 border border-border-subtle/50 opacity-70'
                      : message.level === 'error' 
                      ? 'bg-red-500/10 border border-red-500/20' 
                      : message.level === 'warn'
                      ? 'bg-yellow-500/10 border border-yellow-500/20'
                      : 'bg-bg-primary/50 border border-border-subtle'
                  }`}
                >
                  {/* Progress bar for en route stubs */}
                  {message.is_stub && message.stub_id && stubProgress.has(message.stub_id) && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-bg-secondary/50 rounded-b overflow-hidden">
                      <div 
                        className="h-full bg-accent/50 transition-all duration-100"
                        style={{ width: `${stubProgress.get(message.stub_id)}%` }}
                      />
                    </div>
                  )}
                  
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-medium text-accent">{message.from_agent}</span>
                    <span className="text-text-muted">→</span>
                    <span className="text-text-secondary">{message.to_agent || 'All'}</span>
                    
                    {/* Reply indicator */}
                    {message.reply_to && (
                      <span className="text-[10px] px-1 py-0.5 rounded bg-purple-500/20 border border-purple-500/30 text-purple-500 flex items-center gap-0.5">
                        ↩︎ reply
                      </span>
                    )}
                    
                    {/* Status indicator */}
                    {message.status && (
                      <span className={`text-[10px] px-1 py-0.5 rounded border ${
                        message.status === 'en_route' ? 'bg-blue-500/10 border-blue-500/20 text-blue-500' :
                        message.status === 'approaching' ? 'bg-yellow-500/10 border-yellow-500/20 text-yellow-500' :
                        message.status === 'transmitting' ? 'bg-green-500/10 border-green-500/20 text-green-500' :
                        message.status === 'delivered' ? 'bg-bg-secondary/70 border-border-subtle text-text-muted' :
                        message.status === 'failed' ? 'bg-red-500/10 border-red-500/20 text-red-500' :
                        'bg-bg-secondary/70 border-border-subtle'
                      }`}>
                        {message.status === 'en_route' ? '⟳ en route' :
                         message.status === 'approaching' ? '→ approaching' :
                         message.status === 'transmitting' ? '⚡ transmitting' :
                         message.status === 'delivered' ? `✓ ${message.tx_duration ? `${message.tx_duration}ms` : 'delivered'}` :
                         message.status === 'failed' ? '✗ failed' :
                         message.message_type}
                      </span>
                    )}
                    
                    {!message.status && message.message_type && (
                      <span className="text-[10px] px-1 py-0.5 rounded bg-bg-secondary/70 border border-border-subtle">
                        {message.message_type}
                      </span>
                    )}
                    
                    <span className="ml-auto text-[10px] text-text-muted">
                      {formatTime(message.timestamp)}
                    </span>
                  </div>
                  <div className="text-text-secondary whitespace-pre-wrap break-words">
                    {message.content}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

BurstRow.displayName = 'BurstRow';

export const VirtualizedBurstList = memo(({
  bursts,
  expandedBursts,
  stubProgress,
  toggleBurst,
  formatTime,
  formatTimeRange,
  height,
  width
}: VirtualizedBurstListProps) => {
  // Calculate row height based on whether burst is expanded
  const getItemSize = useCallback((index: number) => {
    const burst = bursts[index];
    const isExpanded = expandedBursts.has(index);
    
    // Base height for collapsed burst
    let itemHeight = 52; // Header height + padding
    
    if (isExpanded) {
      // Add height for each message
      itemHeight += burst.messages.length * 60; // Approximate height per message
      itemHeight += 20; // Extra padding for expanded content
    }
    
    return itemHeight;
  }, [bursts, expandedBursts]);

  const itemData = {
    bursts,
    expandedBursts,
    stubProgress,
    toggleBurst,
    formatTime,
    formatTimeRange
  };

  return (
    <List
      height={height}
      itemCount={bursts.length}
      itemSize={getItemSize}
      width={width}
      itemData={itemData}
      overscanCount={3}
      className="scrollbar-thin scrollbar-thumb-border-subtle scrollbar-track-bg-secondary"
    >
      {BurstRow}
    </List>
  );
});

VirtualizedBurstList.displayName = 'VirtualizedBurstList';