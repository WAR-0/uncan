export interface Tab {
  id: string;
  title: string;
  terminalId: string;
  isActive: boolean;
}

export type AgentType = 'Grey' | 'Light' | 'Dark' | string;
export type AgentStatus = 'idle' | 'thinking' | 'responding';

export interface Agent {
  type: AgentType;
  status: AgentStatus;
  lastActivity?: Date;
}

export interface AgentSuggestion {
  id: string;
  agent: AgentType;
  content: string;
  timestamp: Date;
  position?: { line: number; column: number };
  priority?: 'low' | 'medium' | 'high';
}

export interface AgentMessage {
  from_agent: string;
  to_agent: string;
  message_type: 'greeting' | 'question' | 'response' | 'task';
  content: string;
  conversation_id: string;
  timestamp: string;
}

export interface TerminalState {
  id: string;
  cwd: string;
  command?: string;
  output?: string;
}

export * from './tauri';
export * from './session';
export * from './orchestration-mvp';