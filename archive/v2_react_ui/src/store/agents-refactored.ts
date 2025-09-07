import { create } from 'zustand';
import { Agent, AgentStatus, Task, TaskStatus, AnalysisResult } from '../types/backend-events';

interface AgentAction {
  agentId: string;
  action: string;
  status: 'started' | 'completed' | 'failed';
  result?: any;
  timestamp: string;
}

interface AgentStore {
  // State from backend
  agents: Record<string, Agent>;
  tasks: Record<string, Task>;
  analysisResults: Record<string, AnalysisResult>;
  orchestrationMode: string;
  
  // UI-only state
  selectedAgentId: string | null;
  selectedTaskId: string | null;
  agentActions: AgentAction[];
  expandedAgents: Set<string>;
  
  // Actions - No API calls, only state updates
  registerAgent: (agentInfo: { id: string; name: string; capabilities: string[] }) => void;
  updateAgentStatus: (agentId: string, status: AgentStatus) => void;
  setAgentAction: (agentId: string, action: string, status: 'started' | 'completed' | 'failed', result?: any) => void;
  
  addTask: (task: Task) => void;
  updateTaskStatus: (taskId: string, status: TaskStatus) => void;
  
  addAnalysisResult: (analysis: AnalysisResult) => void;
  setOrchestrationMode: (mode: string) => void;
  
  // UI actions
  selectAgent: (agentId: string | null) => void;
  selectTask: (taskId: string | null) => void;
  toggleAgentExpanded: (agentId: string) => void;
  
  // Getters
  getAgent: (agentId: string) => Agent | null;
  getTask: (taskId: string) => Task | null;
  getAgentTasks: (agentId: string) => Task[];
  getActiveTasks: () => Task[];
  getAgentsByCapability: (capability: string) => Agent[];
}

export const useAgentStore = create<AgentStore>((set, get) => ({
  // Initial state
  agents: {},
  tasks: {},
  analysisResults: {},
  orchestrationMode: 'Manual',
  selectedAgentId: null,
  selectedTaskId: null,
  agentActions: [],
  expandedAgents: new Set(),
  
  // Actions
  registerAgent: ({ id, name, capabilities }) => set((state) => {
    // Create a minimal agent if it doesn't exist
    if (state.agents[id]) return state;
    
    const agent: Agent = {
      id,
      name,
      agent_type: 'Director', // Default, will be updated by backend
      status: { type: 'Idle' },
      capabilities,
      configuration: {},
      last_activity: new Date().toISOString(),
    };
    
    return {
      agents: {
        ...state.agents,
        [id]: agent,
      },
    };
  }),
  
  updateAgentStatus: (agentId, status) => set((state) => {
    const agent = state.agents[agentId];
    if (!agent) return state;
    
    return {
      agents: {
        ...state.agents,
        [agentId]: {
          ...agent,
          status,
          last_activity: new Date().toISOString(),
        },
      },
    };
  }),
  
  setAgentAction: (agentId, action, status, result) => set((state) => {
    const newAction: AgentAction = {
      agentId,
      action,
      status,
      result,
      timestamp: new Date().toISOString(),
    };
    
    // Keep last 100 actions
    const updatedActions = [newAction, ...state.agentActions].slice(0, 100);
    
    return {
      agentActions: updatedActions,
    };
  }),
  
  addTask: (task) => set((state) => ({
    tasks: {
      ...state.tasks,
      [task.id]: task,
    },
  })),
  
  updateTaskStatus: (taskId, status) => set((state) => {
    const task = state.tasks[taskId];
    if (!task) return state;
    
    const now = new Date().toISOString();
    const updates: Partial<Task> = { status };
    
    // Update timestamps based on status
    if (status.type === 'InProgress' && !task.started_at) {
      updates.started_at = now;
    } else if (
      (status.type === 'Completed' || status.type === 'Failed' || status.type === 'Cancelled') &&
      !task.completed_at
    ) {
      updates.completed_at = now;
    }
    
    return {
      tasks: {
        ...state.tasks,
        [taskId]: {
          ...task,
          ...updates,
        },
      },
    };
  }),
  
  addAnalysisResult: (analysis) => set((state) => ({
    analysisResults: {
      ...state.analysisResults,
      [analysis.id]: analysis,
    },
  })),
  
  setOrchestrationMode: (mode) => set({ orchestrationMode: mode }),
  
  // UI actions
  selectAgent: (agentId) => set({ selectedAgentId: agentId }),
  
  selectTask: (taskId) => set({ selectedTaskId: taskId }),
  
  toggleAgentExpanded: (agentId) => set((state) => {
    const expanded = new Set(state.expandedAgents);
    if (expanded.has(agentId)) {
      expanded.delete(agentId);
    } else {
      expanded.add(agentId);
    }
    return { expandedAgents: expanded };
  }),
  
  // Getters
  getAgent: (agentId) => {
    const state = get();
    return state.agents[agentId] || null;
  },
  
  getTask: (taskId) => {
    const state = get();
    return state.tasks[taskId] || null;
  },
  
  getAgentTasks: (agentId) => {
    const state = get();
    return Object.values(state.tasks).filter(task => task.assigned_agent === agentId);
  },
  
  getActiveTasks: () => {
    const state = get();
    return Object.values(state.tasks).filter(
      task => task.status.type === 'Pending' || task.status.type === 'InProgress'
    );
  },
  
  getAgentsByCapability: (capability) => {
    const state = get();
    return Object.values(state.agents).filter(agent => 
      agent.capabilities.includes(capability)
    );
  },
}));