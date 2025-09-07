export type AgentChatter = {
  from_agent: string;
  to_agent?: string;
  message_type?: string;
  content: string;
  conversation_id?: string;
  timestamp?: string;
  level?: 'info' | 'warn' | 'error';
  direction?: 'in' | 'out';
  stub_id?: string;
  is_stub?: boolean;
  message_id?: string;
  approach_ms?: number;
  tx_start_time?: number;
  tx_duration?: number;
  status?: 'en_route' | 'approaching' | 'transmitting' | 'delivered' | 'failed';
  reply_to?: string;
};

export type MessageBurst = {
  id: string;
  messages: AgentChatter[];
  participants: Set<string>;
  count: number;
  startTime: string;
  endTime: string;
  highestLevel: 'info' | 'warn' | 'error';
  unreadCount: number;
  hasBeenViewed: boolean;
};