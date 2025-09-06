import { create } from 'zustand';

interface StateError {
  domain: string;
  error: string;
  context?: any;
  timestamp: string;
}

interface ConnectionStore {
  // Connection state
  connectionStatus: 'connected' | 'disconnected' | 'error' | 'reconnecting';
  lastEventTime: Date | null;
  eventCount: number;
  
  // Domain initialization tracking
  initializedDomains: Set<string>;
  
  // Error tracking
  errors: StateError[];
  
  // Queue for offline actions
  actionQueue: Array<{
    id: string;
    action: () => Promise<any>;
    timestamp: Date;
    retries: number;
  }>;
  
  // Actions
  setConnectionStatus: (status: ConnectionStore['connectionStatus']) => void;
  setLastEventTime: (time: Date) => void;
  setEventCount: (count: number) => void;
  setDomainInitialized: (domain: string) => void;
  addError: (error: StateError) => void;
  clearErrors: () => void;
  
  // Queue management
  queueAction: (action: () => Promise<any>) => string;
  dequeueAction: (id: string) => void;
  processQueue: () => Promise<void>;
  
  // Getters
  isConnected: () => boolean;
  getRecentErrors: (limit?: number) => StateError[];
  getTimeSinceLastEvent: () => number | null;
}

export const useConnectionStore = create<ConnectionStore>((set, get) => ({
  // Initial state
  connectionStatus: 'disconnected',
  lastEventTime: null,
  eventCount: 0,
  initializedDomains: new Set(),
  errors: [],
  actionQueue: [],
  
  // Actions
  setConnectionStatus: (status) => set({ connectionStatus: status }),
  
  setLastEventTime: (time) => set({ lastEventTime: time }),
  
  setEventCount: (count) => set({ eventCount: count }),
  
  setDomainInitialized: (domain) => set((state) => {
    const domains = new Set(state.initializedDomains);
    domains.add(domain);
    return { initializedDomains: domains };
  }),
  
  addError: (error) => set((state) => ({
    errors: [error, ...state.errors].slice(0, 100), // Keep last 100 errors
  })),
  
  clearErrors: () => set({ errors: [] }),
  
  // Queue management
  queueAction: (action) => {
    const id = `action-${Date.now()}-${Math.random()}`;
    set((state) => ({
      actionQueue: [
        ...state.actionQueue,
        {
          id,
          action,
          timestamp: new Date(),
          retries: 0,
        },
      ],
    }));
    return id;
  },
  
  dequeueAction: (id) => set((state) => ({
    actionQueue: state.actionQueue.filter(item => item.id !== id),
  })),
  
  processQueue: async () => {
    const state = get();
    if (state.connectionStatus !== 'connected' || state.actionQueue.length === 0) {
      return;
    }
    
    const queue = [...state.actionQueue];
    for (const item of queue) {
      try {
        await item.action();
        get().dequeueAction(item.id);
      } catch (error) {
        // Increment retry count
        set((state) => ({
          actionQueue: state.actionQueue.map(queueItem =>
            queueItem.id === item.id
              ? { ...queueItem, retries: queueItem.retries + 1 }
              : queueItem
          ),
        }));
        
        // Remove if too many retries
        if (item.retries >= 3) {
          get().dequeueAction(item.id);
          get().addError({
            domain: 'queue',
            error: `Failed to process queued action after ${item.retries} retries`,
            context: { actionId: item.id },
            timestamp: new Date().toISOString(),
          });
        }
      }
    }
  },
  
  // Getters
  isConnected: () => get().connectionStatus === 'connected',
  
  getRecentErrors: (limit = 10) => {
    const state = get();
    return state.errors.slice(0, limit);
  },
  
  getTimeSinceLastEvent: () => {
    const state = get();
    if (!state.lastEventTime) return null;
    return Date.now() - state.lastEventTime.getTime();
  },
}));