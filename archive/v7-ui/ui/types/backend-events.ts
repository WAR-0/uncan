// Backend event types matching Rust AppEvent enum

export interface EventMetadata {
  sequence: number;
  timestamp: string;
  source: string;
}

export interface EventEnvelope<T = AppEvent> {
  metadata: EventMetadata;
  event: T;
}

// Chat types
export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata: Record<string, any>;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  created_at: string;
  updated_at: string;
  metadata: Record<string, string>;
}

export interface ProviderSettings {
  active_provider: string;
  providers: Record<string, ProviderConfig>;
  default_model: string;
  temperature: number;
  max_tokens: number;
}

export interface ProviderConfig {
  name: string;
  api_key?: string;
  base_url?: string;
  models: string[];
}

// Terminal types
export interface TerminalSession {
  id: string;
  name: string;
  working_directory: string;
  environment: Record<string, string>;
  command_history: ExecutedCommand[];
  output_buffer: TerminalOutput[];
  created_at: string;
  last_activity: string;
  is_active: boolean;
}

export interface ExecutedCommand {
  command: string;
  arguments: string[];
  working_directory: string;
  exit_code?: number;
  started_at: string;
  completed_at?: string;
  duration_ms?: number;
}

export interface TerminalOutput {
  session_id: string;
  content: string;
  output_type: 'Stdout' | 'Stderr' | 'SystemMessage';
  timestamp: string;
}

export type ExecutionState = 
  | { type: 'Idle' }
  | { type: 'Running'; command: string; pid?: number; started_at: string }
  | { type: 'Cancelled' }
  | { type: 'Failed'; error: string };

// Orchestration types
export interface Agent {
  id: string;
  name: string;
  agent_type: 'Director' | 'Terminal' | 'Context' | 'Chat' | { Custom: string };
  status: AgentStatus;
  capabilities: string[];
  configuration: Record<string, any>;
  last_activity: string;
}

export type AgentStatus = 
  | { type: 'Idle' }
  | { type: 'Working' }
  | { type: 'Waiting' }
  | { type: 'Error'; message: string }
  | { type: 'Offline' };

export interface Task {
  id: string;
  name: string;
  description: string;
  assigned_agent: string;
  status: TaskStatus;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  dependencies: string[];
  created_at: string;
  started_at?: string;
  completed_at?: string;
  result?: any;
}

export type TaskStatus =
  | { type: 'Pending' }
  | { type: 'InProgress' }
  | { type: 'Completed' }
  | { type: 'Failed'; reason: string }
  | { type: 'Cancelled' };

export interface AnalysisResult {
  id: string;
  analysis_type: AnalysisType;
  target: string;
  result: any;
  confidence: number;
  timestamp: string;
  agent_id: string;
}

export type AnalysisType =
  | 'CodeComplexity'
  | 'SecurityVulnerability'
  | 'PerformanceBottleneck'
  | 'CodeQuality'
  | 'DependencyAnalysis'
  | { Custom: string };

// WorkOrder types (Wave 1)
export type WOStatus = 'Queued' | 'Active' | 'WaitingApproval' | 'Blocked' | 'Done';

export interface WorkOrder {
  id: string;
  title: string;
  goal: string;
  scope_repo: string;
  scope_path: string;
  deps: string[];
  acceptance: string[];
  branch: string;
  status: WOStatus;
  assignees: string[];
  created_at: string;
  updated_at: string;
}

// Event types matching Rust AppEvent
export type AppEvent =
  // Chat events
  | { type: 'ChatMessageAdded'; payload: { conversation_id: string; message: Message } }
  | { type: 'ChatConversationCreated'; payload: { conversation: Conversation } }
  | { type: 'ChatConversationDeleted'; payload: { conversation_id: string } }
  | { type: 'ChatProviderSettingsUpdated'; payload: { settings: ProviderSettings } }
  | { type: 'ChatCacheCleared'; payload: { cleared_count: number } }
  
  // Terminal events
  | { type: 'TerminalOutputReceived'; payload: { session_id: string; output: string; output_type: 'Stdout' | 'Stderr' | 'SystemMessage' } }
  | { type: 'TerminalCommandExecuted'; payload: { session_id: string; command: string; working_directory: string } }
  | { type: 'TerminalCommandCompleted'; payload: { session_id: string; exit_code: number; duration_ms: number } }
  | { type: 'TerminalSessionCreated'; payload: { session: TerminalSession } }
  | { type: 'TerminalSessionClosed'; payload: { session_id: string } }
  | { type: 'TerminalExecutionStateChanged'; payload: { session_id: string; old_state: ExecutionState; new_state: ExecutionState } }
  
  // Orchestration events
  | { type: 'AgentRegistered'; payload: { agent_id: string; agent_name: string; capabilities: string[] } }
  | { type: 'AgentStatusChanged'; payload: { agent_id: string; old_status: AgentStatus; new_status: AgentStatus } }
  | { type: 'AgentActionStarted'; payload: { agent_id: string; action: string } }
  | { type: 'AgentActionCompleted'; payload: { agent_id: string; action: string; success: boolean; result?: any } }
  | { type: 'TaskCreated'; payload: { task: Task } }
  | { type: 'TaskStatusChanged'; payload: { task_id: string; old_status: TaskStatus; new_status: TaskStatus } }
  | { type: 'AnalysisCompleted'; payload: { analysis: AnalysisResult } }
  | { type: 'OrchestrationModeChanged'; payload: { old_mode: string; new_mode: string } }
  
  // WorkOrder events
  | { type: 'WorkOrderCreated'; payload: { work_order: WorkOrder } }
  | { type: 'WorkOrderUpdated'; payload: { work_order: WorkOrder } }
  | { type: 'WorkOrderStatusChanged'; payload: { work_order_id: string; old_status: WOStatus; new_status: WOStatus } }
  | { type: 'WorkOrdersReady'; payload: { work_order_ids: string[] } }
  
  // Lease events (file-level leases with TTL)
  | { type: 'LeaseGranted'; payload: { path: string; work_order: string; holder: string; ttl: string } }
  | { type: 'LeaseDenied'; payload: { path: string; work_order: string; requested_by: string; holder: string } }
  | { type: 'LeaseExpired'; payload: { path: string; work_order: string; holder: string } }
  
  // Scheduler/turn events
  | { type: 'SchedulerTick'; payload: { tick: number; interval_ms: number; ready_work_orders: number } }
  | { type: 'TurnUpdate'; payload: { work_order_id: string; agent_id: string; budget_tokens: number; budget_millis: number } }
  | { type: 'TurnCompleted'; payload: { work_order_id: string; agent_id: string; used_tokens: number; elapsed_ms: number } }
  // Metrics
  | { type: 'MetricsSnapshot'; payload: { summary: any } }
  
  // System events
  | { type: 'StateError'; payload: { domain: string; error: string; context?: any } }
  | { type: 'StateInitialized'; payload: { domain: string } };

// Helper type guards
export const isChatEvent = (event: AppEvent): event is Extract<AppEvent, { type: `Chat${string}` }> => {
  return event.type.startsWith('Chat');
};

export const isTerminalEvent = (event: AppEvent): event is Extract<AppEvent, { type: `Terminal${string}` }> => {
  return event.type.startsWith('Terminal');
};

export const isOrchestrationEvent = (event: AppEvent): event is Extract<AppEvent, { type: `Agent${string}` | `Task${string}` | `Analysis${string}` | `Orchestration${string}` }> => {
  return event.type.startsWith('Agent') || event.type.startsWith('Task') || event.type.startsWith('Analysis') || event.type.startsWith('Orchestration');
};

export const isSystemEvent = (event: AppEvent): event is Extract<AppEvent, { type: `State${string}` }> => {
  return event.type.startsWith('State');
};