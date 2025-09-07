import { create } from 'zustand';
import { WorkOrder, WOStatus } from '@/types/backend-events';
import { LeaseOverlay, WorkOrderEdge } from '@/types/orchestration-mvp';
import { v4 as uuidv4 } from 'uuid';
import { Tab, Agent, AgentType, AgentStatus, AgentSuggestion } from '@/types';

interface AppState {
  tabs: Tab[];
  activeTabId: string | null;
  agents: Record<AgentType, Agent>;
  suggestions: AgentSuggestion[];
  loading: {
    agentRequests: Record<string, boolean>;
    terminalCreation: Record<string, boolean>;
  };
  errors: {
    agent: string | null;
    terminal: string | null;
  };
  terminalStates: Record<string, {
    status: 'creating' | 'connected' | 'failed' | 'disconnected';
    retryCount: number;
    lastError?: string;
  }>;
  
  addTab: (title?: string) => void;
  removeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateTabTitle: (id: string, title: string) => void;
  
  updateAgentStatus: (type: AgentType, status: AgentStatus) => void;
  addSuggestion: (suggestion: Omit<AgentSuggestion, 'id' | 'timestamp'>) => void;
  dismissSuggestion: (id: string) => void;
  
  setAgentLoading: (requestId: string, loading: boolean) => void;
  setTerminalLoading: (terminalId: string, loading: boolean) => void;
  setError: (type: 'agent' | 'terminal', error: string | null) => void;
  clearErrors: () => void;
  
  updateTerminalState: (terminalId: string, status: 'creating' | 'connected' | 'failed' | 'disconnected', error?: string) => void;
  incrementTerminalRetry: (terminalId: string) => void;
  resetTerminalRetry: (terminalId: string) => void;

  // Orchestration (Wave 3) - WorkOrder DAG UI state
  workOrders: Record<string, WorkOrder>;
  edges: WorkOrderEdge[];
  leases: LeaseOverlay[];
  statusCounts: Record<WOStatus, number>;
  recentActivity: Array<{ id: string; ts: number; kind: 'status' | 'lease' | 'edge' }>; // for minimap heatmap

  upsertWorkOrder: (wo: WorkOrder) => void;
  setWorkOrderStatus: (id: string, status: WOStatus) => void;
  setEdges: (edges: WorkOrderEdge[]) => void;
  markReadyEdges: (readyIds: string[]) => void; // ready edges by target WO id
  setLeaseOverlay: (lease: LeaseOverlay) => void;
  removeLeaseByPath: (path: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  tabs: [],
  activeTabId: null,
  agents: {
    Grey: { type: 'Grey', status: 'idle' },
    Light: { type: 'Light', status: 'idle' },
    Dark: { type: 'Dark', status: 'idle' },
  },
  suggestions: [],
  loading: {
    agentRequests: {},
    terminalCreation: {},
  },
  errors: {
    agent: null,
    terminal: null,
  },
  terminalStates: {},

  // Orchestration
  workOrders: {},
  edges: [],
  leases: [],
  statusCounts: {
    Queued: 0,
    Active: 0,
    WaitingApproval: 0,
    Blocked: 0,
    Done: 0,
  },
  recentActivity: [],

  addTab: (title = 'New Tab') => set((state) => {
    const newTab: Tab = {
      id: `tab-${uuidv4()}`,
      title,
      terminalId: `terminal-${uuidv4()}`,
      isActive: true,
    };
    
    
    const updatedTabs = state.tabs.map(tab => ({ ...tab, isActive: false }));
    
    return {
      tabs: [...updatedTabs, newTab],
      activeTabId: newTab.id,
    };
  }),

  removeTab: (id) => set((state) => {
    const filteredTabs = state.tabs.filter(tab => tab.id !== id);
    let newActiveTabId = state.activeTabId;

    if (state.activeTabId === id && filteredTabs.length > 0) {
      const lastTab = filteredTabs[filteredTabs.length - 1];
      lastTab.isActive = true;
      newActiveTabId = lastTab.id;
    }

    return {
      tabs: filteredTabs,
      activeTabId: filteredTabs.length > 0 ? newActiveTabId : null,
    };
  }),

  setActiveTab: (id) => set((state) => ({
    tabs: state.tabs.map(tab => ({
      ...tab,
      isActive: tab.id === id,
    })),
    activeTabId: id,
  })),

  updateTabTitle: (id, title) => set((state) => ({
    tabs: state.tabs.map(tab =>
      tab.id === id ? { ...tab, title } : tab
    ),
  })),

  updateAgentStatus: (type, status) => set((state) => ({
    agents: {
      ...state.agents,
      [type]: {
        ...state.agents[type],
        status,
        lastActivity: new Date(),
      },
    },
  })),

  addSuggestion: (suggestion) => set((state) => ({
    suggestions: [
      ...state.suggestions,
      {
        ...suggestion,
        id: `suggestion-${uuidv4()}`,
        timestamp: new Date(),
      },
    ],
  })),

  dismissSuggestion: (id) => set((state) => ({
    suggestions: state.suggestions.filter(s => s.id !== id),
  })),

  setAgentLoading: (requestId, loading) => set((state) => ({
    loading: {
      ...state.loading,
      agentRequests: {
        ...state.loading.agentRequests,
        [requestId]: loading,
      },
    },
  })),

  setTerminalLoading: (terminalId, loading) => set((state) => ({
    loading: {
      ...state.loading,
      terminalCreation: {
        ...state.loading.terminalCreation,
        [terminalId]: loading,
      },
    },
  })),

  setError: (type, error) => set((state) => ({
    errors: {
      ...state.errors,
      [type]: error,
    },
  })),

  clearErrors: () => set(() => ({
    errors: {
      agent: null,
      terminal: null,
    },
  })),

  updateTerminalState: (terminalId, status, error) => set((state) => ({
    terminalStates: {
      ...state.terminalStates,
      [terminalId]: {
        ...state.terminalStates[terminalId],
        status,
        lastError: error,
        retryCount: state.terminalStates[terminalId]?.retryCount || 0,
      },
    },
  })),

  incrementTerminalRetry: (terminalId) => set((state) => ({
    terminalStates: {
      ...state.terminalStates,
      [terminalId]: {
        ...state.terminalStates[terminalId],
        retryCount: (state.terminalStates[terminalId]?.retryCount || 0) + 1,
      },
    },
  })),

  resetTerminalRetry: (terminalId) => set((state) => ({
    terminalStates: {
      ...state.terminalStates,
      [terminalId]: {
        ...state.terminalStates[terminalId],
        retryCount: 0,
      },
    },
  })),


  // Orchestration reducers
  upsertWorkOrder: (wo) => set((state) => {
    const next = { ...state.workOrders, [wo.id]: wo };
    // recompute counts for the 5 statuses of interest
    const counts: Record<WOStatus, number> = {
      Queued: 0, Active: 0, WaitingApproval: 0, Blocked: 0, Done: 0,
    } as Record<WOStatus, number>;
    Object.values(next).forEach(w => {
      const s = w.status as WOStatus;
      if (counts[s] !== undefined) counts[s]++;
    });
    return {
      workOrders: next,
      statusCounts: counts,
      recentActivity: [{ id: wo.id, ts: Date.now(), kind: 'status' as const }, ...state.recentActivity].slice(0, 200),
    };
  }),
  setWorkOrderStatus: (id, status) => set((state) => {
    const existing = state.workOrders[id];
    if (!existing) return {} as any;
    const updated: WorkOrder = { ...existing, status };
    const next = { ...state.workOrders, [id]: updated };
    const counts: Record<WOStatus, number> = {
      Queued: 0, Active: 0, WaitingApproval: 0, Blocked: 0, Done: 0,
    } as Record<WOStatus, number>;
    Object.values(next).forEach(w => {
      const s = w.status as WOStatus;
      if (counts[s] !== undefined) counts[s]++;
    });
    return {
      workOrders: next,
      statusCounts: counts,
      recentActivity: [{ id, ts: Date.now(), kind: 'status' as const }, ...state.recentActivity].slice(0, 200),
    };
  }),
  setEdges: (edges) => set((state) => ({
    edges,
    recentActivity: [{ id: 'edges', ts: Date.now(), kind: 'edge' as const }, ...state.recentActivity].slice(0, 200),
  })),
  markReadyEdges: (readyTargets) => set((state) => ({
    edges: state.edges.map(e => ({ ...e, ready: readyTargets.includes(e.to) })),
  })),
  setLeaseOverlay: (lease) => set((state) => {
    const filtered = state.leases.filter(l => l.path !== lease.path);
    return {
      leases: [lease, ...filtered].slice(0, 200),
      recentActivity: [{ id: lease.path, ts: Date.now(), kind: 'lease' as const }, ...state.recentActivity].slice(0, 200),
    };
  }),
  removeLeaseByPath: (path) => set((state) => ({
    leases: state.leases.filter(l => l.path !== path),
  })),
}));

export const useStore = useAppStore;