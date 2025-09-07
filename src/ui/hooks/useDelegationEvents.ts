import { useState, useCallback } from 'react';

export interface DelegationEvent {
  id: string;
  type: 'delegation' | 'status_update' | 'terminal_output' | 'task_complete';
  parentId?: string;
  nodeId?: string;
  agentName: string;
  agentType: string;
  message: string;
  status?: 'active' | 'completed' | 'error' | 'pending';
  timestamp: string;
  terminalOutput?: string;
  taskId?: string;
}

interface UseDelegationEventsResult {
  events: DelegationEvent[];
  isConnected: boolean;
  error: string | null;
  reconnect: () => void;
  connectionAttempts: number;
}

export function useDelegationEvents(): UseDelegationEventsResult {
  const [events] = useState<DelegationEvent[]>([]);
  
  // DISABLED: WebSocket connection not needed - agent system is integrated in Tauri
  // The agent system is now part of the Tauri backend, not a separate service
  
  const reconnect = useCallback(() => {
  }, []);

  return {
    events,
    isConnected: false, // Always false since we're not using WebSocket
    error: null,
    reconnect,
    connectionAttempts: 0,
  };
}