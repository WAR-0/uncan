// Event type definitions for proper TypeScript typing

export interface TauriEvent<T = unknown> {
  payload: T;
}

export interface AgentSystemEvent {
  status?: string;
  error?: string;
}

export interface MessagingEvent {
  status?: string;
  error?: string;
}

export interface AgentStatusUpdateEvent {
  agent: string;
  state?: string;
  message?: string;
  task?: string;
  progress?: number;
  turn?: number;
}

export interface DelegationUpdateEvent {
  from?: string;
  to?: string;
  agents?: string[];
  tasks?: string[];
  description?: string;
  turn?: number;
  priority?: string;
  estimatedTime?: string;
}

export interface TurnUpdateEvent {
  turn: number;
}

export interface DelegationCompleteEvent {
  delegationId: string;
  agentId: string;
}

export interface TerminalOutputEvent {
  terminal_id: string;
  data: number[];
}

export interface ContextUpdateEvent {
  terminal_id: string;
  context: any;
}

export interface StreamingUpdateEvent {
  message_id: string;
  content: string;
  done: boolean;
}

export interface DirectorTypingEvent {
  isTyping: boolean;
}

export interface MessageEvent {
  id: string;
  type: string;
  content: string;
  timestamp: string;
  conversation_id?: string;
}

export interface AgentResponseEvent {
  agent_id?: string;
  agent_name?: string;
  response?: string;
  message?: string;
}