// Tauri API type definitions for Uncan.AI

// Terminal size for creating and resizing terminals
export interface TerminalSize {
  rows: number;
  cols: number;
}

// Agent request structure
export interface AgentRequest {
  context: TerminalContext;
  request_type: 'command_help' | 'error_analysis' | 'suggestion' | 'general';
}

// Terminal context for agent analysis
export interface TerminalContext {
  cwd: string;
  recent_output: string[];
  current_command?: string;
  exit_code?: number;
  environment?: Record<string, string>;
  shell?: string;
  timestamp: number;
}

// Agent response types
export interface FormattedResponse {
  agent_type: string;
  content: string;
  display_type: 'inline' | 'toast' | 'panel';
  metadata?: {
    position?: { line: number; column: number };
    priority?: 'low' | 'medium' | 'high';
    auto_dismiss?: boolean;
    dismiss_after_ms?: number;
  };
}

// Agent communication message for real-time discussions
export interface AgentCommunicationMessage {
  id?: string;
  from_agent: string;
  to_agent: string;
  message_type: 'greeting' | 'question' | 'response' | 'task' | 'delegation';
  content: string;
  conversation_id: string;
  timestamp: string;
  metadata?: {
    priority?: 'high' | 'medium' | 'low';
    confidence?: number;
  };
}

// Tauri command definitions (invoke)
export interface TauriCommands {
  // Terminal management
  create_terminal: (args: { id: string; size: TerminalSize }) => Promise<string>;
  write_terminal: (args: { id: string; data: Uint8Array }) => Promise<void>;
  resize_terminal: (args: { id: string; size: TerminalSize }) => Promise<void>;
  close_terminal: (args: { id: string }) => Promise<void>;
  
  // Agent interaction
  request_agent_help: (args: { terminal_id: string; request: AgentRequest }) => Promise<string>;
  get_agent_status: () => Promise<AgentSystemStatus>;
  
  // Context extraction
  get_terminal_context: (args: { terminal_id: string }) => Promise<TerminalContext>;
  
  // Project and file system
  get_project_info: () => Promise<ProjectInfo>;
  get_current_dir: () => Promise<string>;
  get_home_dir: () => Promise<string>;
  
  // Settings and preferences
  get_settings: () => Promise<AppSettings>;
  update_settings: (args: { settings: Partial<AppSettings> }) => Promise<void>;
  
  // Performance monitoring
  get_performance_metrics: () => Promise<PerformanceMetrics>;
}

// Tauri event definitions (listen)
export interface TauriEvents {
  // Terminal events
  terminal_output: { terminal_id: string; data: number[] };
  terminal_closed: { terminal_id: string };
  
  // Agent events
  agent_responses: FormattedResponse[];
  agent_request_sent: { id: string };
  agent_response_received: { id: string; responses: FormattedResponse[] };
  agent_status_changed: { agent_type: string; status: 'idle' | 'thinking' | 'responding' };
  
  // Agent communication events
  'agent-communication': AgentCommunicationMessage;
  'agent-message': AgentCommunicationMessage; // Backward compatibility
  
  // System events
  backend_error: { error: string; context?: string };
  backend_ready: void;
  messaging_ready: { status: string };
  messaging_error: { error: string };
  agent_system_ready: { status: string };
  agent_system_error: { error: string };
  performance_warning: { metric: string; value: number; threshold: number };
}

// Helper type for event payloads
export type EventPayload<K extends keyof TauriEvents> = TauriEvents[K];

// Settings structure
export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  terminal: {
    fontSize: number;
    fontFamily: string;
    cursorStyle: 'block' | 'underline' | 'bar';
    scrollback: number;
  };
  agents: {
    enabled: boolean;
    autoSuggest: boolean;
    responseDelay: number;
  };
  performance: {
    enableWebGL: boolean;
    maxTerminals: number;
  };
}

// Agent system status
export interface AgentSystemStatus {
  agents: Array<{
    type: string;
    status: 'idle' | 'thinking' | 'responding';
    response_time_ms: number;
    last_active: number;
  }>;
  total_requests: number;
  average_response_time_ms: number;
}

// Project information
export interface ProjectInfo {
  name: string;
  description?: string;
  version?: string;
  path?: string;
  has_uncan_config: boolean;
}

// Performance metrics
export interface PerformanceMetrics {
  terminal_render_fps: number;
  agent_response_ms: number;
  memory_usage_mb: number;
  cpu_usage_percent: number;
  active_terminals: number;
}

// Error types
export interface TauriError {
  message: string;
  code?: string;
  details?: unknown;
}

// Type-safe invoke wrapper
import { invoke as tauriInvoke } from '@tauri-apps/api/core';

export async function invoke<K extends keyof TauriCommands>(
  command: K,
  args?: Parameters<TauriCommands[K]>[0]
): Promise<ReturnType<TauriCommands[K]>> {
  try {
    return await tauriInvoke(command, args) as ReturnType<TauriCommands[K]>;
  } catch (error) {
    throw {
      message: `Failed to invoke ${command}`,
      code: 'INVOKE_ERROR',
      details: error
    } as TauriError;
  }
}

// Type-safe listen wrapper
import { listen as tauriListen, type UnlistenFn } from '@tauri-apps/api/event';

export async function listen<K extends keyof TauriEvents>(
  event: K,
  handler: (payload: EventPayload<K>) => void
): Promise<UnlistenFn> {
  return tauriListen<EventPayload<K>>(event, (event) => {
    handler(event.payload);
  });
}