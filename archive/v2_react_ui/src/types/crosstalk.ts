// CrossTalk data structures matching PostgreSQL schema

export interface Channel {
  id: string;
  name: string;
  type: 'task' | 'integration' | 'debug' | 'review' | 'general';
  visibility: 'public' | 'private';
  participants: string[]; // Array of agent IDs, '*' means all
  purpose: string;
  created_at: Date;
  created_by: string;
  metadata?: Record<string, any>;
}

export interface CrossTalkMessage {
  id: string;
  channel_id: string;
  thread_id?: string;
  from_agent: string; // Can be 'user:userId' for user messages
  content: string;
  mentions: string[]; // Array of mentioned agent IDs
  visibility: 'public' | 'private';
  message_type?: 'question' | 'answer' | 'update' | 'request';
  priority?: 'low' | 'medium' | 'high';
  task_id?: string;
  created_at: Date;
  metadata?: Record<string, any>;
}

export interface ConversationThread {
  id: string;
  channel_id: string;
  topic: string;
  started_by: string;
  participants: string[];
  status: 'active' | 'resolved' | 'blocked';
  resolution?: string;
  created_at: Date;
  resolved_at?: Date;
  metadata?: Record<string, any>;
  message_count?: number;
  last_activity?: Date;
}

export interface ChannelObserver {
  id: string;
  channel_id: string;
  user_id: string;
  joined_at: Date;
  last_read_at: Date;
  notification_preferences: {
    mentions: boolean;
    all_messages: boolean;
  };
}

export interface AgentPresence {
  agent_id: string;
  channel_id: string;
  status: 'active' | 'idle' | 'away';
  last_activity: Date;
}

export interface MentionSuggestion {
  id: string;
  name: string;
  status: 'connected' | 'disconnected' | 'error';
  worktree?: string;
  capabilities?: string[];
}

// UI State interfaces
export interface CrossTalkUIState {
  selectedChannelId: string | null;
  selectedThreadId: string | null;
  showThreadView: boolean;
  unreadCounts: Record<string, number>;
  mentionInput: string;
  mentionSuggestions: MentionSuggestion[];
  showMentionDropdown: boolean;
  isTyping: boolean;
  typingAgents: Record<string, boolean>;
}

// Event types for real-time updates
export interface CrossTalkEvent {
  type: 'message' | 'thread_created' | 'thread_updated' | 'agent_typing' | 'agent_presence';
  payload: any;
  timestamp: Date;
}

// Default channels that match schema
export const DEFAULT_CHANNELS: Channel[] = [
  {
    id: 'task-delegation',
    name: '#task-delegation',
    type: 'task',
    visibility: 'public',
    participants: ['director', 'developer', 'test', 'ui-frontend'],
    purpose: 'Task assignment and clarification',
    created_at: new Date(),
    created_by: 'system'
  },
  {
    id: 'integration',
    name: '#integration',
    type: 'integration',
    visibility: 'public',
    participants: ['developer', 'ui-frontend', 'test', 'integration'],
    purpose: 'Component integration discussions',
    created_at: new Date(),
    created_by: 'system'
  },
  {
    id: 'debug-help',
    name: '#debug-help',
    type: 'debug',
    visibility: 'public',
    participants: ['*'],
    purpose: 'Debugging assistance and problem solving',
    created_at: new Date(),
    created_by: 'system'
  },
  {
    id: 'code-review',
    name: '#code-review',
    type: 'review',
    visibility: 'public',
    participants: ['developer', 'test', 'context-bridge'],
    purpose: 'Code review discussions',
    created_at: new Date(),
    created_by: 'system'
  }
];