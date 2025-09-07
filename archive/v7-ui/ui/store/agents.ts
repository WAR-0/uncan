import { create } from 'zustand'
import { invoke, listen } from '@/utils/tauriApi'

export interface DirectorTask {
  task_id: string
  description: string
  dependencies: string[]
  assigned_to: string | null
  status: 'unassigned' | 'assigned' | 'in_progress' | 'completed' | 'blocked'
  estimated_complexity: 'low' | 'medium' | 'high'
  required_context: string[]
  deliverables: string[]
  created_at: string
  updated_at: string
}

export interface Agent {
  id: string
  name: string
  status: 'connected' | 'disconnected' | 'error'
  last_seen?: string
  error_message?: string
  capabilities?: string[]
  worktree?: string
  currentTask?: string
  progress?: number
  turn?: number
  assignedTasks?: string[] // Array of task_ids
}

export interface AgentState {
  agents: Agent[]
  tasks: DirectorTask[]
  isLoading: boolean
  error: string | null
  connectionStatus: 'connected' | 'disconnected' | 'error'
  isAgentSystemReady: boolean
  agentSystemError: string | null
  isInitializing: boolean
  fetchAgents: () => Promise<void>
  retryConnection: () => Promise<void>
  setError: (error: string | null) => void
  initializeAgentSystem: () => Promise<void>
  updateAgent: (agentId: string, updates: Partial<Agent>) => void
  addTasks: (tasks: DirectorTask[]) => void
  updateTask: (taskId: string, updates: Partial<DirectorTask>) => void
  deleteTask: (taskId: string) => void
  editTask: (taskId: string, updates: Partial<DirectorTask>) => void
  assignTask: (taskId: string, agentId: string) => void
  completeTask: (taskId: string) => void
  getTasksByAgent: (agentId: string) => DirectorTask[]
  getAvailableTasks: () => DirectorTask[]
  getAllTasks: () => DirectorTask[]
}

export const useAgentStore = create<AgentState>((set, get) => ({
  agents: [],
  tasks: [],
  isLoading: false,
  error: null,
  connectionStatus: 'disconnected',
  isAgentSystemReady: false,
  agentSystemError: null,
  isInitializing: false,

  fetchAgents: async () => {
    const { isAgentSystemReady } = get()
    
    if (!isAgentSystemReady) {
      set({ 
        error: 'Agent system not ready. Please wait for initialization.',
        isLoading: false
      })
      return
    }
    
    set({ isLoading: true, error: null })
    
    try {
      // Try to get real agent status
      const result = await invoke('get_agent_status', {})
      // Process agent status from backend
      
      // Handle both array and object with agents property
      const agentStatus = result?.agents || result
      
      if (agentStatus && Array.isArray(agentStatus)) {
        const agents: Agent[] = agentStatus.map((agent: any) => ({
          id: agent.id || agent.agent_id || `agent-${Math.random()}`,
          name: agent.name || agent.agent_name || 'Unknown Agent',
          status: agent.connected ? 'connected' : 
                 agent.error ? 'error' : 'disconnected',
          last_seen: agent.last_seen,
          error_message: agent.error,
          capabilities: agent.capabilities,
          worktree: agent.worktree
        }))
        
        set({ 
          agents,
          isLoading: false,
          error: null,
          connectionStatus: agents.some(a => a.status === 'connected') ? 'connected' : 'disconnected'
        })
      } else {
        // No agents found - this is the real state, not an error
        set({
          agents: [],
          isLoading: false,
          error: 'No agents currently running',
          connectionStatus: 'disconnected'
        })
      }
    } catch (error: any) {
      
      // Show actual connection errors instead of fake progress
      const errorMessage = error.message || 'Failed to connect to agent system'
      
      set({
        agents: [],
        isLoading: false,
        error: errorMessage,
        connectionStatus: 'error'
      })
    }
  },

  retryConnection: async () => {
    const { fetchAgents } = get()
    await fetchAgents()
  },

  setError: (error: string | null) => {
    set({ error })
  },

  updateAgent: (agentId: string, updates: Partial<Agent>) => {
    set(state => ({
      agents: state.agents.map(agent => 
        agent.id === agentId || agent.name === agentId
          ? { ...agent, ...updates, last_seen: new Date().toISOString() }
          : agent
      )
    }))
  },

  initializeAgentSystem: async () => {
    const { isInitializing, isAgentSystemReady } = get()
    
    // Prevent multiple initializations
    if (isInitializing || isAgentSystemReady) {
      // Already initialized or initializing, skipping
      return
    }
    
    set({ isInitializing: true })
    // Starting agent system initialization
    
    try {
      // Set up listeners for agent system events
      void await listen('agent_system_ready', () => {
        console.log('[Agent Store] agent_system_ready event received!')
        // Agent system ready event received
        set({ 
          isAgentSystemReady: true, 
          agentSystemError: null,
          isInitializing: false
        })
        // Auto-fetch agents when system becomes ready
        get().fetchAgents()
      })

      void await listen('agent_system_error', (event: any) => {
        set({ 
          isAgentSystemReady: false,
          agentSystemError: event.payload?.error || 'Agent system failed to initialize',
          isInitializing: false
        })
      })

      // Listen for task updates from Director
      void await listen('director_tasks_update', (event: any) => {
        console.log('[Task Update] Director tasks received:', event.payload)
        const tasks = event.payload?.tasks || []
        set({ tasks })
      })

      void await listen('task_assignment', (event: any) => {
        console.log('[Task Assignment] Task assigned:', event.payload)
        const { task_id, agent_id } = event.payload
        get().assignTask(task_id, agent_id)
      })

      void await listen('task_status_update', (event: any) => {
        console.log('[Task Status] Task status update:', event.payload)
        const { task_id, status } = event.payload
        get().updateTask(task_id, { status })
      })

      // Store cleanup functions (though Zustand doesn't have a built-in cleanup)
      
      // Temporary fallback: If no event received after 5 seconds, try fetching agents
      setTimeout(() => {
        const state = get()
        if (!state.isAgentSystemReady && state.isInitializing) {
          console.log('[Agent Store] No agent_system_ready event after 5s, attempting direct fetch')
          set({ 
            isAgentSystemReady: true, 
            agentSystemError: null,
            isInitializing: false
          })
          get().fetchAgents()
        }
      }, 5000)
    } catch (error) {
      set({
        agentSystemError: 'Failed to connect to agent system',
        isAgentSystemReady: false,
        isInitializing: false
      })
    }
  },

  addTasks: (tasks: DirectorTask[]) => {
    set(state => ({
      tasks: [...state.tasks, ...tasks]
    }))
  },

  updateTask: (taskId: string, updates: Partial<DirectorTask>) => {
    set(state => ({
      tasks: state.tasks.map(task =>
        task.task_id === taskId
          ? { ...task, ...updates, updated_at: new Date().toISOString() }
          : task
      )
    }))
  },

  assignTask: (taskId: string, agentId: string) => {
    set(state => {
      const updatedTasks = state.tasks.map(task =>
        task.task_id === taskId
          ? { ...task, assigned_to: agentId, status: 'assigned' as const, updated_at: new Date().toISOString() }
          : task
      )
      
      const updatedAgents = state.agents.map(agent =>
        agent.id === agentId
          ? { 
              ...agent, 
              assignedTasks: [...(agent.assignedTasks || []), taskId],
              currentTask: taskId 
            }
          : agent
      )
      
      return { tasks: updatedTasks, agents: updatedAgents }
    })
  },

  getTasksByAgent: (agentId: string) => {
    const { tasks } = get()
    return tasks.filter(task => task.assigned_to === agentId)
  },

  getAvailableTasks: () => {
    const { tasks } = get()
    return tasks.filter(task => task.status === 'unassigned')
  },

  deleteTask: (taskId: string) => {
    set(state => {
      // Remove task from tasks array
      const updatedTasks = state.tasks.filter(task => task.task_id !== taskId)
      
      // Remove task from agent assignments
      const updatedAgents = state.agents.map(agent => ({
        ...agent,
        assignedTasks: agent.assignedTasks?.filter(id => id !== taskId),
        currentTask: agent.currentTask === taskId ? undefined : agent.currentTask
      }))
      
      return { tasks: updatedTasks, agents: updatedAgents }
    })
  },

  editTask: (taskId: string, updates: Partial<DirectorTask>) => {
    set(state => ({
      tasks: state.tasks.map(task =>
        task.task_id === taskId
          ? { ...task, ...updates, updated_at: new Date().toISOString() }
          : task
      )
    }))
  },

  completeTask: (taskId: string) => {
    set(state => ({
      tasks: state.tasks.map(task =>
        task.task_id === taskId
          ? { ...task, status: 'completed' as const, updated_at: new Date().toISOString() }
          : task
      )
    }))
  },

  getAllTasks: () => {
    return get().tasks
  }
}))

// Export a hook for easy component usage
export const useAgents = () => {
  const store = useAgentStore()
  
  // Initialize agent system on first use
  if (!store.isAgentSystemReady && !store.agentSystemError && !store.isInitializing) {
    store.initializeAgentSystem()
  }
  
  return store
}