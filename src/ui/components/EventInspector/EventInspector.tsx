import { useOpLog } from '@/hooks/useOpLog';

interface EventInspectorProps {
  nodeId?: string;
  className?: string;
}

export function EventInspector({ nodeId, className = '' }: EventInspectorProps) {
  const { events, connectionStatus, error, reconnect, clearEvents } = useOpLog({ 
    nodeId,
    maxEvents: 50 
  });

  const formatTimestamp = (ts: string | number) => {
    // Handle both Unix timestamp (number) and ISO string formats
    const date = typeof ts === 'string' ? new Date(ts) : new Date(ts);
    return date.toISOString().slice(11, -1); // HH:mm:ss.SSS
  };

  const getEventColor = (eventType: string) => {
    switch (eventType) {
      case 'GateReleased':
        return 'text-success';
      case 'GateBlocked':
        return 'text-error';
      case 'NodeStateChanged':
        return 'text-accent';
      default:
        return 'text-text-secondary';
    }
  };

  return (
    <div className={`h-full flex flex-col ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-border-subtle">
        <h3 className="text-sm font-medium text-text-primary">Event Inspector</h3>
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${
            connectionStatus === 'connected' ? 'bg-success' :
            connectionStatus === 'connecting' ? 'bg-warning animate-pulse' :
            'bg-error'
          }`} />
          <span className="text-xs text-text-muted">
            {connectionStatus}
          </span>
          {error && (
            <button
              onClick={reconnect}
              className="text-xs text-error hover:text-error-hover cursor-pointer"
              title={error}
            >
              Retry
            </button>
          )}
          <button
            onClick={clearEvents}
            className="text-xs text-text-muted hover:text-text-secondary cursor-pointer"
            title="Clear events"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Node Selection */}
      <div className="p-3 border-b border-border-subtle">
        <div className="text-xs text-text-muted mb-1">Selected Node:</div>
        <div className="text-sm text-text-primary font-mono">
          {nodeId || 'No node selected'}
        </div>
      </div>

      {/* Events List */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto">
          {events.length === 0 ? (
            <div className="p-4 text-center text-text-muted text-sm">
              {nodeId ? 'No events yet' : 'Select a node to view events'}
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {events.map((event, index) => (
                <div 
                  key={`${event.id}-${index}`}
                  className="p-2 rounded bg-bg-tertiary border border-border-subtle hover:bg-hover transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className={`text-xs font-medium ${getEventColor(event.type)}`}>
                        {event.type}
                      </div>
                      <div className="text-xs text-text-muted mt-1">
                        {formatTimestamp(event.ts)}
                      </div>
                      {Object.keys(event.payload).length > 0 && (
                        <div className="text-xs text-text-secondary mt-1 font-mono">
                          {Object.entries(event.payload)
                            .filter(([key]) => key !== 'node_id')
                            .map(([key, value]) => (
                              <div key={key}>
                                {key}: {JSON.stringify(value)}
                              </div>
                            ))
                          }
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="p-2 border-t border-border-subtle">
        <div className="text-xs text-text-muted text-center">
          Showing last {events.length}/50 events
        </div>
      </div>
    </div>
  );
}