// Tauri-based agent event stream for unified desktop architecture
import { invoke, listen } from '../utils/tauriApi'

export interface AgentEvent {
  id: string
  type: 'delegation' | 'status_update' | 'response' | 'context_analysis' | 'coordination'
  agent: string
  parentId?: string
  message: string
  data?: any
  timestamp: Date
  priority: 'low' | 'medium' | 'high'
}

export interface AgentStatus {
  name: string
  status: 'idle' | 'thinking' | 'working' | 'coordinating' | 'blocked'
  currentTask?: string
  progress?: number
  lastUpdate: Date
  color: string
  specialization: string[]
}

type EventHandler = (...args: any[]) => void;

export class AgentEventStream {
  private eventHandlers: { [eventName: string]: EventHandler[] } = {};
  
  on(eventName: string, handler: EventHandler) {
    if (!this.eventHandlers[eventName]) {
      this.eventHandlers[eventName] = [];
    }
    this.eventHandlers[eventName].push(handler);
  }
  
  emit(eventName: string, ...args: any[]) {
    const handlers = this.eventHandlers[eventName];
    if (handlers) {
      handlers.forEach(handler => handler(...args));
    }
  }
  private isConnected = false
  private events: AgentEvent[] = []
  private agents: Map<string, AgentStatus> = new Map()
  private unlisteners: Array<() => void> = []

  constructor() {
    this.initializeAgents()
    this.setupTauriListeners()
  }

  private initializeAgents() {
    const defaultAgents: AgentStatus[] = [
      {
        name: 'Director',
        status: 'idle',
        lastUpdate: new Date(),
        color: '#89dceb',
        specialization: ['coordination', 'task delegation', 'system oversight'],
      },
      {
        name: 'Grey',
        status: 'idle',
        lastUpdate: new Date(),
        color: '#6c7086',
        specialization: ['context analysis', 'error detection', 'general assistance'],
      },
      {
        name: 'Light',
        status: 'idle',
        lastUpdate: new Date(),
        color: '#89b4fa',
        specialization: ['code optimization', 'build systems', 'performance'],
      },
      {
        name: 'Dark',
        status: 'idle',
        lastUpdate: new Date(),
        color: '#cba6f7',
        specialization: ['security', 'monitoring', 'system health'],
      },
    ]

    defaultAgents.forEach(agent => {
      this.agents.set(agent.name, agent)
    })
  }

  private async setupTauriListeners() {
    try {
      // Listen for agent events from Tauri backend
      const unlistenAgentEvent = await listen<any>('agent_event', (event) => {
        this.handleAgentEvent(event.payload)
      })
      this.unlisteners.push(unlistenAgentEvent)

      // Listen for agent status updates
      const unlistenAgentStatus = await listen<any>('agent_status', (event) => {
        this.handleAgentStatus(event.payload)
      })
      this.unlisteners.push(unlistenAgentStatus)

      // Listen for connection status
      const unlistenConnection = await listen<any>('agent_connection', (event) => {
        this.isConnected = event.payload.connected
        this.emit(event.payload.connected ? 'connected' : 'disconnected')
      })
      this.unlisteners.push(unlistenConnection)

      // Initialize connection
      await this.checkConnection()
      
    } catch (error) {
      this.emit('error', error)
    }
  }

  private async checkConnection() {
    try {
      const status = await invoke('get_agent_system_status')
      this.isConnected = status?.connected || false
      this.emit(this.isConnected ? 'connected' : 'disconnected')
      
      // Update agent statuses if available
      if (status?.agents) {
        status.agents.forEach((agentData: any) => {
          this.updateAgentStatusFromData(agentData)
        })
      }
    } catch (error) {
      this.isConnected = false
      this.emit('disconnected')
    }
  }

  private handleAgentEvent(payload: any) {
    // Convert backend agent event to our format
    const agentEvent: AgentEvent = {
      id: payload.id || `event-${Date.now()}-${payload.agent_id || 'unknown'}`,
      type: this.mapEventType(payload.type),
      agent: payload.agent_id || payload.agent || 'Unknown',
      message: payload.content || payload.message || '',
      data: payload.data || payload,
      timestamp: payload.timestamp ? new Date(payload.timestamp) : new Date(),
      priority: payload.priority || 'medium',
      parentId: payload.parent_id
    }
    this.addEvent(agentEvent)
  }

  private handleAgentStatus(payload: any) {
    const agentName = payload.agent_id || payload.name
    if (!agentName) return

    this.updateAgentStatus(
      agentName,
      payload.status || 'idle',
      payload.current_task || payload.currentTask,
      payload.progress
    )
  }

  private updateAgentStatusFromData(agentData: any) {
    const agent = this.agents.get(agentData.name)
    if (agent) {
      agent.status = agentData.status || 'idle'
      agent.currentTask = agentData.current_task
      agent.progress = agentData.progress
      agent.lastUpdate = new Date()
      this.emit('agentStatusUpdate', agent)
    }
  }

  private mapEventType(backendType: string): AgentEvent['type'] {
    switch (backendType) {
      case 'agent_response':
      case 'response':
        return 'response'
      case 'delegation':
      case 'task_delegation':
        return 'delegation'
      case 'status':
      case 'status_update':
        return 'status_update'
      case 'context':
      case 'context_analysis':
        return 'context_analysis'
      case 'coordination':
        return 'coordination'
      default:
        return 'status_update'
    }
  }

  private addEvent(event: AgentEvent) {
    this.events.push(event)
    if (this.events.length > 100) {
      this.events = this.events.slice(-100)
    }
    this.emit('event', event)
  }

  private updateAgentStatus(agentName: string, status: AgentStatus['status'], currentTask?: string, progress?: number) {
    const agent = this.agents.get(agentName)
    if (agent) {
      agent.status = status
      agent.currentTask = currentTask
      agent.progress = progress
      agent.lastUpdate = new Date()
      this.emit('agentStatusUpdate', agent)
    }
  }

  // Public API
  getEvents(): AgentEvent[] {
    return [...this.events]
  }

  getAgents(): AgentStatus[] {
    return Array.from(this.agents.values())
  }

  getAgent(name: string): AgentStatus | undefined {
    return this.agents.get(name)
  }

  isConnectionActive(): boolean {
    return this.isConnected
  }

  // Send instruction to agents via Tauri backend
  async sendInstruction(instruction: string, context?: any) {
    // Add to local event stream
    const instructionEvent: AgentEvent = {
      id: `event-${Date.now()}-inst`,
      type: 'delegation',
      agent: 'Human',
      message: instruction,
      timestamp: new Date(),
      priority: 'high',
    }
    this.addEvent(instructionEvent)

    try {
      // Send to backend via Tauri command
      const response = await invoke('send_agent_instruction', {
        instruction,
        context: {
          terminal_id: context?.terminalId || 'desktop-terminal',
          working_dir: context?.workingDir || '/',
          recent_commands: context?.recentCommands || []
        }
      })


      // If backend is not connected, show error
      if (!response || response.error) {
        const errorEvent: AgentEvent = {
          id: `event-${Date.now()}-err`,
          type: 'status_update',
          agent: 'System',
          message: response?.error || 'Failed to send instruction to agent system',
          timestamp: new Date(),
          priority: 'high',
        }
        this.addEvent(errorEvent)
      }
    } catch (error) {
      const errorEvent: AgentEvent = {
        id: `event-${Date.now()}-err`,
        type: 'status_update',
        agent: 'System',
        message: 'Failed to communicate with agent system. Please check the backend.',
        timestamp: new Date(),
        priority: 'high',
      }
      this.addEvent(errorEvent)
    }
  }

  disconnect() {
    // Clean up all listeners
    this.unlisteners.forEach(unlisten => unlisten())
    this.unlisteners = []
    this.isConnected = false
    this.emit('disconnected')
  }
}