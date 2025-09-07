// SwarmEventBus - Single source of truth for all swarm communication events
import { validateSwarmEvent } from './swarm-event-validation';

export type SwarmEventType = 
  | 'agent_intent'
  | 'chase_started'
  | 'proximity_tx_start'
  | 'message_delivered'
  | 'exchange_end'
  | 'turnaround_ready';

export interface SwarmEvent {
  type: SwarmEventType;
  timestamp: number; // Engine time
  realTimestamp: string; // ISO string
  from: string;
  to: string;
  messageId?: string;
  content?: string;
  metadata?: Record<string, any>;
}

export interface AgentIntentEvent extends SwarmEvent {
  type: 'agent_intent';
  priority: number;
}

export interface ChaseStartedEvent extends SwarmEvent {
  type: 'chase_started';
  estimatedDuration: number;
}

export interface ProximityTxStartEvent extends SwarmEvent {
  type: 'proximity_tx_start';
  messageId: string;
  content: string;
}

export interface MessageDeliveredEvent extends SwarmEvent {
  type: 'message_delivered';
  messageId: string;
  content: string;
  approachMs: number;
  txMs: number;
}

export interface ExchangeEndEvent extends SwarmEvent {
  type: 'exchange_end';
  messageId?: string;
  success: boolean;
  duration: number;
}

type SwarmEventListener = (event: SwarmEvent) => void;

class SwarmEventBusClass {
  private listeners: Map<SwarmEventType, Set<SwarmEventListener>> = new Map();
  private allListeners: Set<SwarmEventListener> = new Set();
  private eventLog: SwarmEvent[] = [];
  private maxLogSize = 2000;

  emit(event: SwarmEvent) {
    // Validate event before processing
    const validatedEvent = validateSwarmEvent(event, event.type);
    if (!validatedEvent) {
      console.error('[SwarmEventBus] Dropping invalid event:', event);
      return; // Drop invalid events
    }

    // Add to log
    this.eventLog.push(validatedEvent);
    if (this.eventLog.length > this.maxLogSize) {
      this.eventLog.shift();
    }

    // Notify specific listeners
    const typeListeners = this.listeners.get(validatedEvent.type);
    if (typeListeners) {
      typeListeners.forEach(listener => listener(validatedEvent));
    }

    // Notify catch-all listeners
    this.allListeners.forEach(listener => listener(validatedEvent));
  }

  on(eventType: SwarmEventType, listener: SwarmEventListener): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType)!.add(listener);

    // Return unsubscribe function
    return () => {
      this.listeners.get(eventType)?.delete(listener);
    };
  }

  onAll(listener: SwarmEventListener): () => void {
    this.allListeners.add(listener);
    return () => {
      this.allListeners.delete(listener);
    };
  }

  getRecentEvents(count: number = 100): SwarmEvent[] {
    return this.eventLog.slice(-count);
  }

  clear() {
    this.eventLog = [];
  }

  snapshot(): SwarmEvent[] {
    return [...this.eventLog];
  }

  hydrate(events: SwarmEvent[]) {
    this.eventLog = [...events];
  }
}

// Singleton instance
export const SwarmEventBus = new SwarmEventBusClass();