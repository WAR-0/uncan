import { useState, useEffect, useCallback, useRef } from 'react';

interface OpLogEvent {
  id: number;
  ts: string; // ISO timestamp from database
  actor: string;
  type: string;
  payload: {
    gate_id?: string;
    node_id?: string;
    [key: string]: any;
  };
}

interface UseOpLogOptions {
  nodeId?: string; // Filter events for specific node
  eventTypes?: string[]; // Filter for specific event types
  maxEvents?: number; // Maximum events to keep in memory
  reconnectDelay?: number; // Delay before reconnection attempt
}

interface UseOpLogReturn {
  events: OpLogEvent[];
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'error';
  error: string | null;
  reconnect: () => void;
  clearEvents: () => void;
  addEvent: (event: OpLogEvent) => void;
}

export function useOpLog(options: UseOpLogOptions = {}): UseOpLogReturn {
  const {
    nodeId,
    eventTypes,
    maxEvents = 50,
    reconnectDelay = 3000
  } = options;

  const [events, setEvents] = useState<OpLogEvent[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const [error, setError] = useState<string | null>(null);
  
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isManualDisconnect = useRef(false);

  const addEvent = useCallback((event: OpLogEvent) => {
    setEvents(prev => {
      // Apply filters
      let shouldAdd = true;
      
      if (nodeId && event.payload.node_id !== nodeId) {
        shouldAdd = false;
      }
      
      if (eventTypes && eventTypes.length > 0 && !eventTypes.includes(event.type)) {
        shouldAdd = false;
      }
      
      if (!shouldAdd) return prev;
      
      // Add event and maintain max limit
      const updated = [event, ...prev];
      return updated.slice(0, maxEvents);
    });
  }, [nodeId, eventTypes, maxEvents]);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.CONNECTING || wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setConnectionStatus('connecting');
    setError(null);
    isManualDisconnect.current = false;

    try {
      const ws = new WebSocket('ws://localhost:7001');
      wsRef.current = ws;

      ws.onopen = () => {
        setConnectionStatus('connected');
        setError(null);
        console.log('[useOpLog] WebSocket connected');
      };

      ws.onmessage = (event) => {
        try {
          const opLogEvent: OpLogEvent = JSON.parse(event.data);
          addEvent(opLogEvent);
        } catch (parseError) {
          console.error('[useOpLog] Failed to parse event:', parseError);
        }
      };

      ws.onclose = (event) => {
        setConnectionStatus('disconnected');
        console.log('[useOpLog] WebSocket disconnected:', event.code, event.reason);
        
        // Auto-reconnect unless manually disconnected
        if (!isManualDisconnect.current && !reconnectTimeoutRef.current) {
          reconnectTimeoutRef.current = setTimeout(() => {
            reconnectTimeoutRef.current = null;
            connect();
          }, reconnectDelay);
        }
      };

      ws.onerror = (error) => {
        console.error('[useOpLog] WebSocket error:', error);
        setConnectionStatus('error');
        setError('WebSocket connection failed');
      };

    } catch (err) {
      console.error('[useOpLog] Failed to create WebSocket:', err);
      setConnectionStatus('error');
      setError(err instanceof Error ? err.message : 'Connection failed');
    }
  }, [addEvent, reconnectDelay]);

  const disconnect = useCallback(() => {
    isManualDisconnect.current = true;
    
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    
    setConnectionStatus('disconnected');
  }, []);

  const reconnect = useCallback(() => {
    disconnect();
    setTimeout(() => connect(), 100);
  }, [disconnect, connect]);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  // Auto-connect on mount and when dependencies change
  useEffect(() => {
    connect();
    return disconnect;
  }, [connect, disconnect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, []);

  return {
    events,
    connectionStatus,
    error,
    reconnect,
    clearEvents,
    addEvent
  };
}

// Convenience hook for gate-specific events
export function useGateEvents(nodeId?: string) {
  return useOpLog({
    nodeId,
    eventTypes: ['GateReleased', 'GateBlocked', 'GateCreated', 'GateUpdated'],
    maxEvents: 100
  });
}

// Convenience hook for all node events
export function useNodeEvents(nodeId: string) {
  return useOpLog({
    nodeId,
    maxEvents: 100
  });
}

// Global events hook (no filtering)
export function useGlobalOpLog() {
  return useOpLog({
    maxEvents: 200
  });
}